import { gql } from 'graphql-request';
import type { EmptyResponse } from './emptyResponse';
import { gqlClient } from './common';
import type { FeedData } from './feed';
import {
  BOOKMARKS_FEED_QUERY,
  BookmarkStatus,
  baseFeedSupportedTypes,
} from './feed';
import type { LoggedUser } from '../lib/user';
import { generateQueryKey, RequestKey, StaleTime } from '../lib/query';

export const SET_BOOKMARK_REMINDER = gql`
  mutation SetBookmarkReminder($postId: ID!, $remindAt: DateTime) {
    setBookmarkReminder(postId: $postId, remindAt: $remindAt) {
      _
    }
  }
`;

export interface Bookmark {
  listId?: string;
  createdAt: Date;
  remindAt?: Date;
  archivedAt?: Date | null;
  note?: string | null;
  // Marked read, or viewed since it was last marked unread
  read?: boolean;
}

export const MAX_BOOKMARK_NOTE_LENGTH = 280;

export const SET_BOOKMARK_READ_STATE = gql`
  mutation SetBookmarkReadState($postId: ID!, $read: Boolean!) {
    setBookmarkReadState(postId: $postId, read: $read) {
      _
    }
  }
`;

export const setBookmarkReadState = ({
  postId,
  read,
}: {
  postId: string;
  read: boolean;
}): Promise<EmptyResponse> =>
  gqlClient.request(SET_BOOKMARK_READ_STATE, { postId, read });

export const SET_BOOKMARK_ARCHIVED = gql`
  mutation SetBookmarkArchived($postId: ID!, $archived: Boolean!) {
    setBookmarkArchived(postId: $postId, archived: $archived) {
      _
    }
  }
`;

export const setBookmarkArchived = ({
  postId,
  archived,
}: {
  postId: string;
  archived: boolean;
}): Promise<EmptyResponse> =>
  gqlClient.request(SET_BOOKMARK_ARCHIVED, { postId, archived });

export const SET_BOOKMARK_NOTE = gql`
  mutation SetBookmarkNote($postId: ID!, $note: String) {
    setBookmarkNote(postId: $postId, note: $note) {
      _
    }
  }
`;

export const setBookmarkNote = ({
  postId,
  note,
}: {
  postId: string;
  note?: string | null;
}): Promise<EmptyResponse> =>
  gqlClient.request(SET_BOOKMARK_NOTE, { postId, note: note || null });

export interface BookmarkTagFacet {
  tag: string;
  count: number;
}

export interface BookmarkSourceFacet {
  id: string;
  name: string;
  image?: string | null;
  count: number;
}

export interface BookmarkFacets {
  tags: BookmarkTagFacet[];
  sources: BookmarkSourceFacet[];
  squads: BookmarkSourceFacet[];
}

const BOOKMARK_FACETS_FIELDS = `
      tags {
        tag
        count
      }
      sources {
        id
        name
        image
        count
      }
      squads {
        id
        name
        image
        count
      }
`;

export const BOOKMARK_FACETS_QUERY = gql`
  query BookmarkFacets($listId: ID, $status: BookmarkStatus) {
    bookmarkFacets(listId: $listId, status: $status) {
      ${BOOKMARK_FACETS_FIELDS}
    }
  }
`;

// Its own document so the argument is only sent where it applies
export const BOOKMARK_REMINDER_FACETS_QUERY = gql`
  query BookmarkReminderFacets($status: BookmarkStatus) {
    bookmarkFacets(status: $status, reminderOnly: true) {
      ${BOOKMARK_FACETS_FIELDS}
    }
  }
`;

interface BookmarkFacetsQueryOptionsProps {
  user?: Pick<LoggedUser, 'id'>;
  listId?: string;
  status?: BookmarkStatus;
  reminderOnly?: boolean;
}

// Scoped to the folder and read status, not to the tag or source filters, so
// the chips keep their counts while the user clicks around.
export const bookmarkFacetsQueryOptions = ({
  user,
  listId,
  status = BookmarkStatus.All,
  reminderOnly = false,
}: BookmarkFacetsQueryOptionsProps) => ({
  queryKey: generateQueryKey(RequestKey.BookmarkFacets, user, {
    listId: listId ?? null,
    status,
    reminderOnly,
  }),
  queryFn: async (): Promise<BookmarkFacets> => {
    const { bookmarkFacets } = await gqlClient.request<{
      bookmarkFacets: BookmarkFacets;
    }>(
      reminderOnly ? BOOKMARK_REMINDER_FACETS_QUERY : BOOKMARK_FACETS_QUERY,
      reminderOnly ? { status } : { listId, status },
    );

    return bookmarkFacets;
  },
  staleTime: StaleTime.Default,
});

export const BOOKMARKS_COUNT_QUERY = gql`
  query BookmarksCount(
    $listId: ID
    $status: BookmarkStatus
    $reminderOnly: Boolean
    $tags: [String!]
    $sources: [ID!]
    $query: String
  ) {
    bookmarksCount(
      listId: $listId
      status: $status
      reminderOnly: $reminderOnly
      tags: $tags
      sources: $sources
      query: $query
    )
  }
`;

export interface BookmarksScope {
  listId?: string;
  status?: BookmarkStatus;
  reminderOnly?: boolean;
  tags?: string[];
  sources?: string[];
  // A search spans every folder on the API, like the search results do
  query?: string;
}

// The variables for one view: filters that are off are left out, so the
// unfiltered view keeps one cache entry and one request shape
const getBookmarksScopeVariables = ({
  listId,
  status = BookmarkStatus.All,
  reminderOnly = false,
  tags,
  sources,
  query,
}: BookmarksScope) => ({
  listId,
  status,
  reminderOnly,
  ...(tags?.length && { tags }),
  ...(sources?.length && { sources }),
  ...(query && { query }),
});

// The same posts the view lists, so it is what "Unbookmark all" removes
export const bookmarksCountQueryOptions = ({
  user,
  ...scope
}: BookmarksScope & { user?: Pick<LoggedUser, 'id'> }) => {
  const variables = getBookmarksScopeVariables(scope);

  return {
    queryKey: generateQueryKey(RequestKey.BookmarksCount, user, {
      ...variables,
      listId: variables.listId ?? null,
    }),
    queryFn: async (): Promise<number> => {
      const { bookmarksCount } = await gqlClient.request<{
        bookmarksCount: number;
      }>(BOOKMARKS_COUNT_QUERY, variables);

      return bookmarksCount;
    },
    staleTime: StaleTime.Default,
  };
};

export const REMOVE_BOOKMARKS_MUTATION = gql`
  mutation RemoveBookmarks(
    $listId: ID
    $status: BookmarkStatus
    $reminderOnly: Boolean
    $tags: [String!]
    $sources: [ID!]
    $query: String
  ) {
    removeBookmarks(
      listId: $listId
      status: $status
      reminderOnly: $reminderOnly
      tags: $tags
      sources: $sources
      query: $query
    ) {
      _
    }
  }
`;

export const removeBookmarks = (
  scope: BookmarksScope,
): Promise<EmptyResponse> =>
  gqlClient.request(
    REMOVE_BOOKMARKS_MUTATION,
    getBookmarksScopeVariables(scope),
  );

export interface BookmarkFolder {
  id: string;
  name: string;
  icon?: string | null;
  createdAt: Date;
  updatedAt: Date;
  bookmarks?: Bookmark[];
}

export interface SetBookmarkReminderProps {
  postId: string;
  remindAt?: Date | null;
}

export const setBookmarkReminder = ({
  postId,
  remindAt,
}: SetBookmarkReminderProps): Promise<EmptyResponse> =>
  gqlClient.request(SET_BOOKMARK_REMINDER, {
    postId,
    remindAt: remindAt ? remindAt.toISOString() : null,
  });

export const MOVE_BOOKMARK_TO_FOLDER = gql`
  mutation MoveBookmarkToFolder($postId: ID!, $listId: ID) {
    moveBookmark(id: $postId, listId: $listId) {
      _
    }
  }
`;

export interface MoveBookmarkToFolderProps {
  postId: string;
  listId?: string;
}

export const moveBookmarkToFolder = ({
  postId,
  listId,
}: MoveBookmarkToFolderProps): Promise<EmptyResponse> =>
  gqlClient.request(MOVE_BOOKMARK_TO_FOLDER, {
    postId,
    listId,
  });

export const GET_BOOKMARK_FOLDERS = gql`
  query GetBookmarkFolders {
    bookmarkLists {
      id
      name
      icon
    }
  }
`;

export const getBookmarkFolders = async (): Promise<BookmarkFolder[]> => {
  return gqlClient
    .request<{
      bookmarkLists: Array<BookmarkFolder>;
    }>(GET_BOOKMARK_FOLDERS)
    .then((data) => data.bookmarkLists);
};

export const CREATE_BOOKMARK_FOLDER = gql`
  mutation CreateBookmarkFolder($name: String!, $icon: String) {
    createBookmarkList(name: $name, icon: $icon) {
      id
      name
      icon
    }
  }
`;

export const createBookmarkFolder = async ({
  name,
  icon,
}: Pick<BookmarkFolder, 'name' | 'icon'>): Promise<BookmarkFolder> => {
  return gqlClient
    .request<{
      createBookmarkList: BookmarkFolder;
    }>(CREATE_BOOKMARK_FOLDER, {
      name,
      icon,
    })
    .then((data) => data.createBookmarkList);
};

export const UPDATE_BOOKMARK_FOLDER = gql`
  mutation UpdateBookmarkList($id: ID!, $name: String!, $icon: String) {
    updateBookmarkList(id: $id, name: $name, icon: $icon) {
      icon
      name
    }
  }
`;

export const updateBookmarkFolder = async ({
  id,
  name,
  icon,
}: BookmarkFolder): Promise<BookmarkFolder> => {
  return gqlClient
    .request<{
      updateBookmarkList: BookmarkFolder;
    }>(UPDATE_BOOKMARK_FOLDER, {
      id,
      name,
      icon,
    })
    .then((data) => data.updateBookmarkList);
};

export const DELETE_BOOKMARK_FOLDER = gql`
  mutation RemoveBookmarkList($id: ID!) {
    removeBookmarkList(id: $id) {
      _
    }
  }
`;

export const deleteBookmarkFolder = async (
  id: string,
): Promise<EmptyResponse> => {
  return gqlClient.request(DELETE_BOOKMARK_FOLDER, { id });
};

/** Whether the folder or view keeps any archived bookmark, out of the All list. */
export const archivedBookmarksQueryOptions = ({
  user,
  listId,
  reminderOnly = false,
}: {
  user?: Pick<LoggedUser, 'id'>;
  listId?: string;
  reminderOnly?: boolean;
}) => ({
  queryKey: generateQueryKey(RequestKey.Bookmarks, user, 'archived', {
    listId: listId ?? null,
    reminderOnly,
  }),
  queryFn: () =>
    gqlClient.request<FeedData>(BOOKMARKS_FEED_QUERY, {
      loggedIn: true,
      first: 1,
      ...(listId && { listId }),
      reminderOnly,
      status: BookmarkStatus.Archived,
      supportedTypes: baseFeedSupportedTypes,
    }),
});
