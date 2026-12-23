import { useAuthContext } from '../../../contexts/AuthContext';
import { useConditionalFeature } from '../../../hooks/useConditionalFeature';
import { featureAgentstore } from '../../../lib/featureManagement';

/** Whether to show the ways into Agentstore. */
export const useAgentstoreEnabled = (): boolean => {
  const { isLoggedIn } = useAuthContext();
  const { value } = useConditionalFeature({
    feature: featureAgentstore,
    shouldEvaluate: isLoggedIn,
  });

  return isLoggedIn && value;
};
