import { useSlackShareReturn } from './useSlackShareButton';

interface SlackShareReturnProps {
  search: string;
}

const SlackShareReturn = ({ search }: SlackShareReturnProps): null => {
  useSlackShareReturn(search);

  return null;
};

export default SlackShareReturn;
