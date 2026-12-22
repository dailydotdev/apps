import type { FunnelJSON } from '../types/funnel';
import { ThemeMode } from '../../../contexts/SettingsContext';
import { REQUIRED_TAGS_THRESHOLD } from '../../../components/onboarding/common';
import {
  COMPLETED_STEP_ID,
  FunnelStepTransitionType,
  FunnelStepType,
  NEXT_STEP_ID,
} from '../types/funnel';

/**
 * The signup onboarding funnel served at /onboarding. Keep `id`, `version`
 * and step ids stable: funnel analytics (`funnel_id`, `funnel_version`,
 * `step_id`) are keyed on them, so bump `version` when the flow changes.
 */
export const ONBOARDING_FUNNEL = {
  id: 'organic-v12',
  version: 1,
  entryPoint: 'dac2daa4-6a2f-40fe-9afb-27c40111ad95',
  parameters: {
    theme: {
      mode: ThemeMode.Dark,
    },
  },
  chapters: [
    {
      id: 'a',
      title: 'Onboarding',
      steps: [
        {
          id: 'dac2daa4-6a2f-40fe-9afb-27c40111ad95',
          name: 'Signup',
          type: FunnelStepType.HeroLanding,
          parameters: {
            headline: "Where developers discover what's next",
            background: 'desk',
            imageMode: 'image',
            imageMobile:
              'https://media.daily.dev/image/upload/s--r4MiKjLD--/f_auto/v1743601527/public/login%20background',
            showOrbs: true,
            oauthOrder: 'googleFirst',
            forceDarkTheme: true,
          },
          transitions: [
            {
              on: FunnelStepTransitionType.Complete,
              destination: 'd32c098b-2cae-43c6-b82f-ac2ae47cb5ab',
            },
          ],
        },
        {
          id: 'd32c098b-2cae-43c6-b82f-ac2ae47cb5ab',
          name: 'Who are you',
          type: FunnelStepType.UserRole,
          parameters: {
            headline: '',
            explainer: '',
            cta: '',
            roles: [],
          },
          transitions: [
            {
              on: FunnelStepTransitionType.Complete,
              destination: 'c5f28806-d604-42bd-ad50-a3f175ab9af4',
            },
          ],
        },
        {
          id: 'c5f28806-d604-42bd-ad50-a3f175ab9af4',
          name: 'How did you hear about us',
          type: FunnelStepType.Acquisition,
          parameters: {
            headline: '',
            explainer: '',
            cta: '',
          },
          transitions: [
            {
              on: FunnelStepTransitionType.Complete,
              destination: 'tags',
            },
          ],
        },
        {
          id: 'tags',
          name: 'Tag Selection',
          type: FunnelStepType.EditTags,
          parameters: {
            headline: 'Pick tags that are relevant to you',
            cta: '',
            minimumRequirement: REQUIRED_TAGS_THRESHOLD,
          },
          transitions: [
            {
              on: FunnelStepTransitionType.Complete,
              destination: 'reading_reminder',
            },
          ],
        },
      ],
    },
    {
      id: 'c',
      title: 'Promotions',
      steps: [
        {
          id: 'reading_reminder',
          name: 'Reading Reminder',
          type: FunnelStepType.ReadingReminder,
          parameters: {
            headline: '',
            cta: '',
          },
          transitions: [
            {
              on: FunnelStepTransitionType.Complete,
              destination: 'pwa',
            },
            {
              on: FunnelStepTransitionType.Skip,
              destination: NEXT_STEP_ID,
              placement: 'default',
            },
          ],
        },
        {
          id: 'pwa',
          name: 'Install PWA',
          type: FunnelStepType.InstallPwa,
          parameters: {
            headline: '',
            cta: '',
            explainer: '',
            poster: {
              default:
                'https://daily-now-res.cloudinary.com/image/upload/s--_kFKAft3--/f_auto/v1735045791/web_-_safari_j52hcx',
              chrome:
                'https://daily-now-res.cloudinary.com/image/upload/s--6ajr-Fje--/f_auto/v1735045791/web_-_chrome_we4vak',
            },
            src: {
              default:
                'https://daily-now-res.cloudinary.com/video/upload/s--gN1-dqeq--/v1735029367/web_-_safari_e3wes4.mp4',
              chrome:
                'https://daily-now-res.cloudinary.com/video/upload/s--RD5n9hm9--/v1735044247/web_-_chrome_xavter.mp4',
            },
          },
          transitions: [
            {
              on: FunnelStepTransitionType.Complete,
              destination: 'extension',
            },
            {
              on: FunnelStepTransitionType.Skip,
              destination: NEXT_STEP_ID,
              placement: 'default',
            },
          ],
        },
        {
          id: 'extension',
          name: 'Browser Extension',
          type: FunnelStepType.BrowserExtension,
          transitions: [
            {
              on: FunnelStepTransitionType.Complete,
              destination: COMPLETED_STEP_ID,
            },
            {
              on: FunnelStepTransitionType.Skip,
              destination: COMPLETED_STEP_ID,
              placement: 'default',
            },
          ],
          parameters: {
            headline: 'Transform every new tab into a learning powerhouse',
            explainer:
              'Unlock the power of every new tab with daily.dev extension.<br/>Personalized feed, developer communities, AI search and more!',
            cta: 'Get it for {browser}',
            skip: 'Dare to skip? <strong>You might miss out</strong>.',
            showReviews: false,
          },
        },
      ],
    },
  ],
} as FunnelJSON;
