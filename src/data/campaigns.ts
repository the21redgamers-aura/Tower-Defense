import { EPILOGUE, EPILOGUE_II, MAPS } from './maps';
import type { MapDef } from '../types';

export interface CampaignDef {
  id: number;
  name: string;
  /** Short title shown on tabs. */
  short: string;
  /** Continent name painted on the world map. */
  land: string;
  /** The threat's label in the far corner of the world map. */
  threat: string;
  blurb: string;
  epilogueTitle: string;
  epilogue: string;
}

export const CAMPAIGNS: readonly CampaignDef[] = [
  {
    id: 0, name: 'Campaign I: The Shadow Veil', short: 'I. Shadow Veil', land: 'ELDORIA', threat: 'THE SHADOW VEIL',
    blurb: 'Drive the Shadow Veil out of Eldoria and defeat the Abyssal Dreadlord.',
    epilogueTitle: 'Epilogue: Dawn over Eldoria', epilogue: EPILOGUE,
  },
  {
    id: 1, name: 'Campaign II: The Starfall Reaches', short: 'II. Starfall Reaches', land: 'THE STARFALL REACHES', threat: 'THE SHATTERED SKY',
    blurb: 'Chase the last shard of the Crown across ice, sand and crystal, and face the Hollow Star. New enemies, bosses, ice, ley crystals and the Skyhook Ballista.',
    epilogueTitle: 'Epilogue: A New Star', epilogue: EPILOGUE_II,
  },
];

export const campaignMaps = (c: number): MapDef[] => MAPS.filter((m) => m.campaign === c);
export const campaignOf = (mapId: number): number => MAPS[mapId]?.campaign ?? 0;
/** Position of a map within its campaign, starting at 1 (used for the numbered pins). */
export const mapNumber = (mapId: number): number => campaignMaps(campaignOf(mapId)).findIndex((m) => m.id === mapId) + 1;
export const isCampaignFinale = (mapId: number): boolean => {
  const list = campaignMaps(campaignOf(mapId));
  return list[list.length - 1]?.id === mapId;
};
