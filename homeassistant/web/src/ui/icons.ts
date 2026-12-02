import { svg, type SVGTemplateResult } from 'lit';
import {
  mdiAccessPoint,
  mdiAlarm,
  mdiAlbum,
  mdiHistory,
  mdiArrowLeft,
  mdiAudioInputRca,
  mdiBedDouble,
  mdiBookshelf,
  mdiCar,
  mdiCheck,
  mdiChevronDown,
  mdiChevronUp,
  mdiClose,
  mdiDeleteOutline,
  mdiDesktopClassic,
  mdiDoorOpen,
  mdiDotsHorizontal,
  mdiDumbbell,
  mdiFolderOutline,
  mdiFormatListBulleted,
  mdiLeaf,
  mdiMagnify,
  mdiAccountMusic,
  mdiMusicNote,
  mdiPalette,
  mdiPause,
  mdiPlay,
  mdiPlaylistMusic,
  mdiPlaylistPlay,
  mdiPlaylistPlus,
  mdiPlus,
  mdiPool,
  mdiRepeat,
  mdiRepeatOnce,
  mdiShower,
  mdiShuffleVariant,
  mdiSilverwareForkKnife,
  mdiSkipNext,
  mdiSkipPrevious,
  mdiSleep,
  mdiSofa,
  mdiSpeaker,
  mdiStar,
  mdiStop,
  mdiSwapHorizontal,
  mdiTeddyBear,
  mdiTelevision,
  mdiTimerOutline,
  mdiTuneVariant,
  mdiUnfoldMoreHorizontal,
  mdiVolumeHigh,
  mdiVolumeLow,
  mdiVolumeMedium,
  mdiVolumeOff,
  mdiWaveform,
  mdiWhiteBalanceSunny,
  mdiWifiOff,
  mdiAlertCircleOutline,
  mdiOpenInNew,
  mdiChevronLeft,
  mdiChevronRight,
  mdiDragHorizontalVariant,
  mdiEyeOutline,
  mdiEyeOffOutline,
  mdiMinus,
  mdiPencilOutline,
  mdiStarPlusOutline,
  mdiStarOffOutline,
  mdiContentSaveOutline,
  mdiArrowUp,
  mdiArrowDown,
  mdiHomeOutline,
  mdiRefresh,
} from '@mdi/js';
import type { MediaKind, Player, RoomGroup, SourceKind } from '../model';

export const I = {
  history: mdiHistory,
  play: mdiPlay,
  pause: mdiPause,
  stop: mdiStop,
  next: mdiSkipNext,
  prev: mdiSkipPrevious,
  shuffle: mdiShuffleVariant,
  repeat: mdiRepeat,
  repeatOne: mdiRepeatOnce,
  speaker: mdiSpeaker,
  updown: mdiUnfoldMoreHorizontal,
  timer: mdiTimerOutline,
  sleep: mdiSleep,
  volHigh: mdiVolumeHigh,
  volMed: mdiVolumeMedium,
  volLow: mdiVolumeLow,
  volOff: mdiVolumeOff,
  tune: mdiTuneVariant,
  list: mdiFormatListBulleted,
  search: mdiMagnify,
  close: mdiClose,
  up: mdiChevronUp,
  left: mdiChevronLeft,
  right: mdiChevronRight,
  down: mdiChevronDown,
  radio: mdiAccessPoint,
  tv: mdiTelevision,
  input: mdiAudioInputRca,
  note: mdiMusicNote,
  playlist: mdiPlaylistMusic,
  star: mdiStar,
  more: mdiDotsHorizontal,
  check: mdiCheck,
  palette: mdiPalette,
  plus: mdiPlus,
  offline: mdiWifiOff,
  waveform: mdiWaveform,
  alarm: mdiAlarm,
  trash: mdiDeleteOutline,
  playNext: mdiPlaylistPlay,
  addToQueue: mdiPlaylistPlus,
  replace: mdiSwapHorizontal,
  back: mdiArrowLeft,
  folder: mdiFolderOutline,
  album: mdiAlbum,
  artist: mdiAccountMusic,
  alert: mdiAlertCircleOutline,
  external: mdiOpenInNew,
  drag: mdiDragHorizontalVariant,
  eye: mdiEyeOutline,
  eyeOff: mdiEyeOffOutline,
  minus: mdiMinus,
  pencil: mdiPencilOutline,
  favoriteAdd: mdiStarPlusOutline,
  favoriteRemove: mdiStarOffOutline,
  save: mdiContentSaveOutline,
  arrowUp: mdiArrowUp,
  arrowDown: mdiArrowDown,
  home: mdiHomeOutline,
  refresh: mdiRefresh,
};

export function icon(path: string, size = 20): SVGTemplateResult {
  return svg`<svg class="icon" viewBox="0 0 24 24" width=${size} height=${size} aria-hidden="true"><path d=${path}></path></svg>`;
}

const ROOM_TABLE: [string, string][] = [
  ['bath', mdiShower],
  ['bed', mdiBedDouble],
  ['kitchen', mdiSilverwareForkKnife],
  ['dining', mdiSilverwareForkKnife],
  ['office', mdiDesktopClassic],
  ['study', mdiBookshelf],
  ['tv', mdiTelevision],
  ['media', mdiTelevision],
  ['hobby', mdiPalette],
  ['garage', mdiCar],
  ['garden', mdiLeaf],
  ['patio', mdiWhiteBalanceSunny],
  ['pool', mdiPool],
  ['gym', mdiDumbbell],
  ['kid', mdiTeddyBear],
  ['nursery', mdiTeddyBear],
  ['hall', mdiDoorOpen],
  ['living', mdiSofa],
  ['den', mdiSofa],
  ['family', mdiSofa],
];

/** Icon for a room, from its name, Sonos room icon and speaker model (same rules as the Mac app). */
export function roomIcon(p?: Pick<Player, 'icon' | 'name' | 'model' | 'hasTvInput'>): string {
  if (!p) return mdiSpeaker;
  // The name wins over the Sonos room icon: users rename rooms but rarely change the icon.
  const byName = ROOM_TABLE.find(([k]) => p.name.toLowerCase().includes(k));
  if (byName) return byName[1];
  const byIcon = ROOM_TABLE.find(([k]) => (p.icon ?? '').toLowerCase().includes(k));
  if (byIcon) return byIcon[1];
  const model = (p.model ?? '').toLowerCase();
  if (p.hasTvInput || ['beam', 'arc', 'ray', 'playbar', 'playbase'].some((m) => model.includes(m))) return mdiTelevision;
  return mdiSpeaker;
}

export function sourceIcon(s?: SourceKind): string {
  switch (s) {
    case 'radio':
      return mdiAccessPoint;
    case 'tv':
      return mdiTelevision;
    case 'lineIn':
      return mdiAudioInputRca;
    default:
      return mdiMusicNote;
  }
}

export function groupIcon(g: RoomGroup | undefined, coordinator?: Player) {
  return g ? roomIcon(coordinator) : mdiSpeaker;
}

export function mediaKindIcon(k: MediaKind): string {
  switch (k) {
    case 'track':
      return mdiMusicNote;
    case 'album':
      return mdiAlbum;
    case 'artist':
      return mdiAccountMusic;
    case 'playlist':
      return mdiPlaylistMusic;
    case 'station':
      return mdiAccessPoint;
    case 'folder':
      return mdiFolderOutline;
  }
}

export function volumeIcon(volume: number, muted: boolean) {
  if (muted) return mdiVolumeOff;
  if (volume < 34) return mdiVolumeLow;
  if (volume < 67) return mdiVolumeMedium;
  return mdiVolumeHigh;
}
