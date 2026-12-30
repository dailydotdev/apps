import { gql } from 'graphql-request';
import type { Connection } from '../common';
import { gqlClient } from '../common';
import type { TLocation } from '../autocomplete';
import type { Company } from '../../lib/userCompany';
import { excludeProperties } from '../../lib/utils';

export const profileExperiencesLimit = 3;

type UserGeneralExperience = UserExperience & {
  isOwner: boolean;
  skills?: UserSkill[];
  location?: TLocation;
};

const excludedProperties = [
  'startedAtYear',
  'startedAtMonth',
  'endedAtYear',
  'endedAtMonth',
  'company',
  'current',
  'createdAt',
  'id',
  'location',
  'company',
  'customLocation',
  'image',
  'repositorySearch',
  'storedCustomCompanyName',
];

const USER_EXPERIENCE_FRAGMENT = gql`
  fragment UserExperienceFragment on UserExperience {
    id
    type
    title
    subtitle
    grade
    description
    createdAt
    startedAt
    endedAt
    customCompanyName
    customDomain
    image
    employmentType
    locationType
    verified
    url
    isOwner
    location {
      id
      city
      subdivision
      country
      externalId
    }
    skills {
      value
    }
    company {
      id
      name
      image
    }
    customLocation {
      city
      subdivision
      country
    }
    repository {
      id
      owner
      name
      url
      image
    }
  }
`;

const getExperiencesProps = (props: string) => `
  edges {
    node {
      ...UserExperienceFragment
      ${props}
    }
  }
  pageInfo {
    hasNextPage
    endCursor
  }
`;

const workProps = `
  employmentType
  locationType
  location {
    id
    city
    subdivision
    country
    externalId
  }
  skills {
    value
  }
`;

const USER_EXPERIENCE_BY_ID_QUERY = gql`
  query UserExperienceById($id: ID!) {
    userExperienceById(id: $id) {
      ...UserExperienceFragment
    }
  }
  ${USER_EXPERIENCE_FRAGMENT}
`;

export const getUserExperienceById = async (
  id: string,
  requestHeaders?: HeadersInit,
): Promise<UserGeneralExperience | null> => {
  const result = await gqlClient.request(
    USER_EXPERIENCE_BY_ID_QUERY,
    { id },
    requestHeaders,
  );
  return result.userExperienceById;
};

const USER_PROFILE_EXPERIENCES_QUERY = gql`
  query UserExperiences($userId: ID!, $first: Int = 50) {
    work: userExperiences(userId: $userId, type: work, first: $first) {
      ${getExperiencesProps(workProps)}
    }
    education: userExperiences(userId: $userId, type: education, first: $first) {
      ${getExperiencesProps(`subtitle`)}
    }
    project: userExperiences(userId: $userId, type: project, first: $first) {
      ${getExperiencesProps(`url`)}
    }
    opensource: userExperiences(userId: $userId, type: opensource, first: $first) {
      ${getExperiencesProps(`url`)}
    }
    volunteering: userExperiences(userId: $userId, type: volunteering, first: $first) {
      ${getExperiencesProps(`url`)}
    }
    certification: userExperiences(userId: $userId, type: certification, first: $first) {
      ${getExperiencesProps(`
        externalReferenceId
        url
      `)}
    }
  }
  ${USER_EXPERIENCE_FRAGMENT}
`;

const REMOVE_USER_EXPERIENCE = gql`
  mutation RemoveUserExperience($id: ID!) {
    removeUserExperience(id: $id) {
      _
    }
  }
`;

export const removeUserExperience = async (id: string) => {
  const result = await gqlClient.request(REMOVE_USER_EXPERIENCE, { id });
  return result;
};

export enum UserExperienceType {
  Work = 'work',
  Education = 'education',
  Project = 'project',
  Certification = 'certification',
  Volunteering = 'volunteering',
  OpenSource = 'opensource',
}

export interface Repository {
  id?: string | null;
  owner?: string | null;
  name: string;
  url: string;
  image?: string | null;
}

export interface UserExperience {
  id: string;
  type: UserExperienceType;
  title: string;
  description?: string | null;
  createdAt: string;
  startedAt?: string | null;
  endedAt?: string | null;
  company?: Company | null;
  customCompanyName?: string | null;
  customDomain?: string | null;
  image?: string | null;
  subtitle?: string | null;
  url?: string | null;
  verified?: boolean | null;
  customLocation?: Partial<Pick<TLocation, 'city' | 'subdivision' | 'country'>>;
  repository?: Repository | null;
}

interface UserSkill {
  value: string;
}

export interface UserExperienceWork extends UserExperience {
  type: UserExperienceType.Work;
  employmentType: number | null;
  locationType: number | null;
  location: TLocation | null;
  skills: UserSkill[];
  verified: boolean | null;
}

export interface UserExperienceEducation extends UserExperience {
  type: UserExperienceType.Education;
  subtitle: string | null;
}

export interface UserExperienceProject extends UserExperience {
  type: UserExperienceType.Project;
  url: string | null;
}

export interface UserExperienceCertification extends UserExperience {
  type: UserExperienceType.Certification;
  externalReferenceId: string | null;
  url: string | null;
}

export interface UserProfileExperienceData {
  work: Connection<UserExperienceWork>;
  education: Connection<UserExperienceEducation>;
  project: Connection<UserExperienceProject>;
  certification: Connection<UserExperienceCertification>;
  opensource: Connection<UserExperienceProject>;
  volunteering: Connection<UserExperienceProject>;
}

export const getUserProfileExperiences = async (
  userId: string,
): Promise<UserProfileExperienceData> => {
  const result = await gqlClient.request<UserProfileExperienceData>(
    USER_PROFILE_EXPERIENCES_QUERY,
    { userId },
  );

  return result;
};

const USER_EXPERIENCES_BY_TYPE_QUERY = gql`
  query UserExperiencesByType(
    $userId: ID!
    $type: UserExperienceType!
    $first: Int
  ) {
    userExperiences(userId: $userId, type: $type, first: $first) {
      edges {
        node {
          ...UserExperienceFragment
        }
      }
      pageInfo {
        hasNextPage
        endCursor
      }
    }
  }
  ${USER_EXPERIENCE_FRAGMENT}
`;

export const getUserExperiencesByType = async (
  userId: string,
  type: UserExperienceType,
  first = 100,
): Promise<Connection<UserExperience>> => {
  const result = await gqlClient.request<{
    userExperiences: Connection<UserExperience>;
  }>(USER_EXPERIENCES_BY_TYPE_QUERY, { userId, type, first });

  return result.userExperiences;
};

const UPSERT_USER_GENERAL_EXPERIENCE = gql`
  mutation UpsertUserGeneralExperience(
    $input: UserGeneralExperienceInput!
    $id: ID
  ) {
    upsertUserGeneralExperience(input: $input, id: $id) {
      id
      type
      title
      subtitle
      description
      startedAt
      endedAt
      company {
        id
        name
      }
      customCompanyName
      customDomain
      image
      url
      grade
      externalReferenceId
      createdAt
    }
  }
`;

export const upsertUserGeneralExperience = async (
  input: UserExperience,
  id?: string,
) => {
  const cleanedInput = excludeProperties(input, [
    ...excludedProperties,
    'skills',
    'locationId',
    'locationType',
    'employmentType',
    'externalLocationId',
    'verified',
  ]);
  const result = await gqlClient.request(UPSERT_USER_GENERAL_EXPERIENCE, {
    input: cleanedInput,
    id,
  });
  return result;
};

const UPSERT_USER_WORK_EXPERIENCE = gql`
  mutation UpsertUserWorkExperience($input: UserExperienceWorkInput!, $id: ID) {
    upsertUserWorkExperience(input: $input, id: $id) {
      id
      type
      title
      subtitle
      description
      startedAt
      endedAt
      company {
        id
        name
      }
      customCompanyName
      customDomain
      image
      employmentType
      location {
        id
        city
        subdivision
        country
      }
      locationType
      skills {
        value
      }
      createdAt
    }
  }
`;

export const upsertUserWorkExperience = async (
  input: UserExperienceWork,
  id?: string,
) => {
  const cleanedInput = excludeProperties(input, [
    ...excludedProperties,
    'url',
    'subtitle',
    'grade',
    'verified',
    'repository',
  ]);

  const result = await gqlClient.request(UPSERT_USER_WORK_EXPERIENCE, {
    input: cleanedInput,
    id,
  });
  return result;
};

export const LINK_VERIFIED_COMPANY_TO_EXPERIENCE = gql`
  mutation LinkVerifiedCompanyToExperience($id: ID!, $companyId: ID!) {
    linkVerifiedCompanyToExperience(id: $id, companyId: $companyId) {
      id
    }
  }
`;

export const linkVerifiedCompanyToExperience = (
  id: string,
  companyId: string,
): Promise<{ linkVerifiedCompanyToExperience: Pick<UserExperience, 'id'> }> =>
  gqlClient.request(LINK_VERIFIED_COMPANY_TO_EXPERIENCE, { id, companyId });
