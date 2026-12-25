import {
  Button,
  ButtonSize,
  ButtonVariant,
} from '@dailydotdev/shared/src/components/buttons/Button';
import type { ReactElement } from 'react';
import React, { useContext, useRef, useState } from 'react';
import ControlledTextField from '@dailydotdev/shared/src/components/fields/ControlledTextField';
import ControlledTextarea from '@dailydotdev/shared/src/components/fields/ControlledTextarea';
import {
  AtIcon,
  UserIcon,
  TerminalIcon,
} from '@dailydotdev/shared/src/components/icons';
import {
  Typography,
  TypographyColor,
  TypographyType,
} from '@dailydotdev/shared/src/components/typography/Typography';
import { FormProvider } from 'react-hook-form';
import classed from '@dailydotdev/shared/src/lib/classed';
import ExperienceSelect from '@dailydotdev/shared/src/components/profile/ExperienceSelect';
import { HorizontalSeparator } from '@dailydotdev/shared/src/components/utilities';
import ControlledMarkdownInput from '@dailydotdev/shared/src/components/fields/MarkdownInput/ControlledMarkdownInput';
import ProfileLocation from '@dailydotdev/shared/src/components/profile/ProfileLocation';
import ControlledAvatarUpload from '@dailydotdev/shared/src/components/profile/ControlledAvatarUpload';
import ControlledCoverUpload from '@dailydotdev/shared/src/components/profile/ControlledCoverUpload';
import AuthContext from '@dailydotdev/shared/src/contexts/AuthContext';
import useUserInfoForm from '@dailydotdev/shared/src/hooks/useUserInfoForm';
import ControlledSwitch from '@dailydotdev/shared/src/components/fields/ControlledSwitch';
import type { SocialLinksInputHandle } from '@dailydotdev/shared/src/components/profile/SocialLinksInput';
import { SocialLinksInput } from '@dailydotdev/shared/src/components/profile/SocialLinksInput';
import { MarkdownCommand } from '@dailydotdev/shared/src/hooks/input/useMarkdownInput';
import { AVATAR_SIZE, COVER_SIZE } from '@dailydotdev/shared/src/lib/imageCrop';
import { useIsPhone } from '@dailydotdev/shared/src/hooks/useViewSize';
import { AccountPageContainer } from '../AccountPageContainer';

const Section = classed('section', 'flex flex-col gap-7');

const ProfileIndex = (): ReactElement => {
  const { user } = useContext(AuthContext);
  const { methods, save, isLoading, isSocialLinksLoading, isSocialLinksError } =
    useUserInfoForm();
  const socialLinksRef = useRef<SocialLinksInputHandle>(null);
  const isPhone = useIsPhone();
  const [hasPendingUrl, setHasPendingUrl] = useState(false);
  // The picture pickers set their fields without marking the form dirty;
  // a new or removed picture clears the stored one.
  const [image, cover] = methods.watch(['image', 'cover']);
  const { isDirty, defaultValues } = methods.formState;
  const hasChanges =
    isDirty ||
    hasPendingUrl ||
    image !== defaultValues?.image ||
    cover !== defaultValues?.cover;

  const handleSubmit = methods.handleSubmit(() => {
    if (socialLinksRef.current && !socialLinksRef.current.flushPendingUrl()) {
      return;
    }

    save();
  });
  return (
    <FormProvider {...methods}>
      <form className="flex flex-1" onSubmit={handleSubmit}>
        <AccountPageContainer
          title="Profile"
          actions={
            <Button
              type="button"
              className="ml-auto"
              variant={ButtonVariant.Primary}
              size={ButtonSize.Small}
              disabled={isLoading || (isPhone && !hasChanges)}
              loading={isLoading}
              onClick={handleSubmit}
            >
              Save
            </Button>
          }
        >
          <div className="flex flex-col gap-6">
            <div className="relative mb-10">
              <ControlledCoverUpload
                name="coverUpload"
                currentImageName="cover"
              />
              <div className="absolute bottom-0 left-6 translate-y-1/2">
                <ControlledAvatarUpload
                  name="upload"
                  currentImageName="image"
                />
              </div>
              <Typography
                className="absolute left-40 right-0 top-full mt-2 text-right"
                type={TypographyType.Footnote}
                color={TypographyColor.Tertiary}
              >
                Cover: {COVER_SIZE.width} x {COVER_SIZE.height} px
                <br />
                Picture: {AVATAR_SIZE.width} x {AVATAR_SIZE.height} px
              </Typography>
            </div>

            <Section className="mt-6">
              <ControlledTextField
                name="name"
                label="Name"
                leftIcon={<UserIcon />}
              />
              <ControlledTextField
                name="username"
                label="Username"
                leftIcon={<AtIcon />}
              />
              <ControlledTextarea name="bio" label="Headline" />
              <ExperienceSelect
                icon={<TerminalIcon />}
                name="experienceLevel"
                placeholder="Experience Level"
              />
              <ControlledSwitch
                name="hideExperience"
                label="Hide work history"
                description="Your work experience and education won't be visible on your public profile"
              />
            </Section>
            <HorizontalSeparator />
            <Section>
              <ProfileLocation
                locationName="externalLocationId"
                defaultValue={user?.location}
              />
            </Section>
            <HorizontalSeparator />
            <Section>
              <div>
                <Typography type={TypographyType.Body} bold>
                  About
                </Typography>
                <Typography
                  type={TypographyType.Callout}
                  color={TypographyColor.Secondary}
                >
                  Share your background, what you&apos;re working on, or what
                  you&apos;re learning. Markdown supported.
                </Typography>
              </div>
              <ControlledMarkdownInput
                name="readme"
                textareaProps={{ rows: 10 }}
                enabledCommand={{
                  [MarkdownCommand.Link]: true,
                  [MarkdownCommand.Emoji]: true,
                  [MarkdownCommand.Gif]: true,
                }}
              />
            </Section>
            <HorizontalSeparator />
            <Section>
              <SocialLinksInput
                ref={socialLinksRef}
                name="socialLinks"
                label="Links"
                hint="Paste any URL and we'll auto-detect the platform"
                isLoading={isSocialLinksLoading}
                isError={isSocialLinksError}
                onPendingUrlChange={setHasPendingUrl}
              />
            </Section>
          </div>
        </AccountPageContainer>
      </form>
    </FormProvider>
  );
};
export default ProfileIndex;
