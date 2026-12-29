import { generateStorageKey, StorageTopic } from '../../lib/storage';
import { storageWrapper } from '../../lib/storageWrapper';
import {
  fontUrl,
  logoPicture,
  teamPhonePicture,
  teamPicture,
} from './chatApps';

// The page waits for its scripts, and before launch for the flag too. All of
// this runs from the document head, so that wait already has the store's color
// and the font is there when the words are.

const openedKey = generateStorageKey(StorageTopic.Popup, 'agentstoreOpened');

export const rememberOpened = (): void =>
  storageWrapper.setItem(openedKey, '1');

export const forgetOpened = (): void => storageWrapper.removeItem(openedKey);

export const forceLight = (): void => {
  document.documentElement.dataset.forcedTheme = 'light';
};

export const stopForcingLight = (): void => {
  delete document.documentElement.dataset.forcedTheme;
};

const preloads = [
  { href: fontUrl, as: 'font', type: 'font/woff2', crossOrigin: '' },
  { href: logoPicture.src, as: 'image' },
  ...[teamPicture, teamPhonePicture].map(({ src, media }) => ({
    href: src,
    as: 'image',
    media,
  })),
];

/** The picked Agents stand in place of the team, so their page skips it. */
export const getFirstPaintScript = (isGated: boolean): string =>
  `(function(){try{
${isGated ? `if(!localStorage.getItem("${openedKey}"))return;` : ''}
var d=document.documentElement;
d.classList.add("light");
d.dataset.forcedTheme="light";
var p=/[?&]agents=/.test(location.search);
${JSON.stringify(preloads)}.forEach(function(l){
if(p&&l.media)return;
document.head.appendChild(Object.assign(document.createElement("link"),{rel:"preload"},l));
});
}catch(e){}})()`;
