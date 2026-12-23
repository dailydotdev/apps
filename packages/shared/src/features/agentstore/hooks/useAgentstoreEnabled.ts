import { useAuthContext } from '../../../contexts/AuthContext';
import { useConditionalFeature } from '../../../hooks/useConditionalFeature';
import { featureAgentstore } from '../../../lib/featureManagement';

/** Whether to show the ways into Agentstore. */
export const useAgentstoreEnabled = (shouldShow = true): boolean => {
  const { isLoggedIn } = useAuthContext();
  const shouldEvaluate = isLoggedIn && shouldShow;
  const { value } = useConditionalFeature({
    feature: featureAgentstore,
    shouldEvaluate,
  });

  return shouldEvaluate && value;
};
