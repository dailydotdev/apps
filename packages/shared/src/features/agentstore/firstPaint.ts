import {
  fontUrl,
  logoPicture,
  teamPhonePicture,
  teamPicture,
} from './chatApps';

// The page waits for its scripts. All of this runs from the document head, so
// that wait already has the store's color and the font is there when the words
// are.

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

/** Pages with one Agent or the picked ones skip the picture of the team. */
export const getFirstPaintScript = (
  hasTeam: boolean,
): string => `(function(){try{
var d=document.documentElement;
d.classList.add("light");
d.dataset.forcedTheme="light";
var p=${!hasTeam}||/[?&]agents=/.test(location.search);
${JSON.stringify(preloads)}.forEach(function(l){
if(p&&l.media)return;
document.head.appendChild(Object.assign(document.createElement("link"),{rel:"preload"},l));
});
}catch(e){}})()`;
