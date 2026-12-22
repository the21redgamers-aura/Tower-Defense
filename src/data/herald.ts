/**
 * Brother Quill, the Herald: an old scribe-knight who writes the Chronicle of the siege as it happens.
 * Line ids are stable: audio files live at public/voice/<id>.mp3 and are matched by id.
 */

export type HeraldTrigger =
  | 'matchStart'
  | 'waveStart'
  | 'waveStartLate'
  | 'eliteWave'
  | 'newEnemy'
  | 'bossArachna'
  | 'bossMalakor'
  | 'bossDreadlord'
  | 'leak'
  | 'lowLives'
  | 'championCrowned'
  | 'championLevelUp'
  | 'bigCombo'
  | 'towerSold'
  | 'firstBuild'
  | 'idle'
  | 'victory'
  | 'flawlessVictory'
  | 'defeat'
  | 'shrineReady'
  | 'bossTelegraph';

export interface HeraldLine {
  id: string;
  text: string;
}

export const HERALD_NAME = 'Brother Quill';

export const HERALD_LINES: Readonly<Record<HeraldTrigger, readonly HeraldLine[]>> = {
  matchStart: [
    { id: 'quill-match-start-1', text: "Ink's wet, quills sharp. Let's write a victory." },
    { id: 'quill-match-start-2', text: 'A fresh page! Nothing spoils a fresh page quite like a siege.' },
    { id: 'quill-match-start-3', text: 'Brother Quill, Herald of the Keep. Do keep this chapter short.' },
    { id: 'quill-match-start-4', text: 'The Chronicle opens. Kindly win in a legible fashion.' },
  ],
  waveStart: [
    { id: 'quill-wave-start-1', text: "Here they come. I'll note the hour... and my mild concern." },
    { id: 'quill-wave-start-2', text: 'Footsteps on the road. Many footsteps. Rude ones.' },
    { id: 'quill-wave-start-3', text: 'Chapter the next: in which monsters arrive. Predictably.' },
    { id: 'quill-wave-start-4', text: 'Another wave. My wrist is already composing your praises.' },
  ],
  waveStartLate: [
    { id: 'quill-wave-late-1', text: 'The final pages approach. Hold fast, and hold my inkpot.' },
    { id: 'quill-wave-late-2', text: 'Nearly done! I can see the margin from here.' },
    { id: 'quill-wave-late-3', text: 'Their numbers swell. Ours shall too, in the retelling.' },
  ],
  eliteWave: [
    { id: 'quill-elite-wave-1', text: 'These ones wear better armour than my entire abbey.' },
    { id: 'quill-elite-wave-2', text: 'Elites! I shall underline them. Twice.' },
    { id: 'quill-elite-wave-3', text: 'A nastier sort this time. Capital letters, I think.' },
  ],
  newEnemy: [
    { id: 'quill-new-enemy-1', text: "Hm. That one isn't in my bestiary. Yet." },
    { id: 'quill-new-enemy-2', text: 'A new horror! Someone fetch me a bigger page.' },
    { id: 'quill-new-enemy-3', text: 'Never seen its like. Shall I spell it with a hiss?' },
  ],
  bossArachna: [
    { id: 'quill-boss-arachna-1', text: 'The Broodqueen! Eight legs, eight grudges. Stamp accordingly.' },
    { id: 'quill-boss-arachna-2', text: 'Arachna comes. I never did like footnotes with legs.' },
  ],
  bossMalakor: [
    { id: 'quill-boss-malakor-1', text: 'Malakor rises. Dead kings make dreadful neighbours.' },
    { id: 'quill-boss-malakor-2', text: 'The Lich King. I wrote his obituary once. He objected.' },
  ],
  bossDreadlord: [
    { id: 'quill-boss-dreadlord-1', text: 'The Dreadlord himself. Ink fails me. Courage must not.' },
    { id: 'quill-boss-dreadlord-2', text: 'The Abyss sends its master. This is the final chapter.' },
  ],
  leak: [
    { id: 'quill-leak-1', text: 'One slipped through! I shall call it a strategic invitation.' },
    { id: 'quill-leak-2', text: "A blot on the page! We'll pretend that was intended." },
    { id: 'quill-leak-3', text: 'It reached the gate. I am writing that very, very small.' },
    { id: 'quill-leak-4', text: 'Ouch. The Keep felt that. So did my handwriting.' },
  ],
  lowLives: [
    { id: 'quill-low-lives-1', text: 'The walls are crumbling! This is not how I wrote it!' },
    { id: 'quill-low-lives-2', text: 'Steady now. Every great chronicle has a desperate middle.' },
    { id: 'quill-low-lives-3', text: "I'm drafting two endings. Please choose the cheerful one." },
  ],
  championCrowned: [
    { id: 'quill-champion-1', text: 'By starlight and stone, I name thee Champion! ...Try to look humble.' },
    { id: 'quill-champion-2', text: 'A Champion crowned! I shall describe the jawline generously.' },
    { id: 'quill-champion-3', text: 'Arise, Champion! The crown is heavy. The paperwork, heavier.' },
  ],
  championLevelUp: [
    { id: 'quill-level-up-1', text: 'Our Champion grows mightier. And, alas, more insufferable.' },
    { id: 'quill-level-up-2', text: 'Another rank! I am running out of fancy adjectives.' },
    { id: 'quill-level-up-3', text: 'Stronger still. Mind the crown on doorframes.' },
  ],
  bigCombo: [
    { id: 'quill-combo-1', text: 'Ha! A whole paragraph of foes, struck out at once!' },
    { id: 'quill-combo-2', text: 'Splendid carnage! I need a second quill for this.' },
    { id: 'quill-combo-3', text: "So many at once! I'll just write 'and the rest'." },
  ],
  towerSold: [
    { id: 'quill-sold-1', text: 'Sold? Ah. I had only just finished drawing it.' },
    { id: 'quill-sold-2', text: 'A prudent sale. Or a panicked one. Ink is impartial.' },
  ],
  firstBuild: [
    { id: 'quill-first-build-1', text: 'The first stone is laid. History leans in.' },
    { id: 'quill-first-build-2', text: 'A tower! Handsome. I shall sketch it in the margin.' },
  ],
  idle: [
    { id: 'quill-idle-1', text: "Ahem. The page is blank, my liege. I'm doodling dragons." },
    { id: 'quill-idle-2', text: 'Still deciding? Take your time. The monsters certainly are.' },
    { id: 'quill-idle-3', text: 'I have sharpened this quill four times now.' },
  ],
  victory: [
    { id: 'quill-victory-1', text: 'Victory! Bind the pages. This one goes on the high shelf.' },
    { id: 'quill-victory-2', text: 'The Keep stands! I may even use the gold ink.' },
    { id: 'quill-victory-3', text: 'And thus the siege ended. Wonderfully. I wrote it that way.' },
  ],
  flawlessVictory: [
    { id: 'quill-flawless-1', text: "Not a single scratch! No one will believe me. I'll exaggerate less." },
    { id: 'quill-flawless-2', text: 'Flawless! A clean page. I may weep on it.' },
  ],
  defeat: [
    { id: 'quill-defeat-1', text: 'Blot the page, sharpen the quill. We go again.' },
    { id: 'quill-defeat-2', text: "The Keep has fallen. I'll call it a first draft." },
    { id: 'quill-defeat-3', text: 'Not our finest chapter. Chronicles have sequels, though.' },
  ],
  shrineReady: [
    { id: 'quill-shrine-1', text: 'The Moon Shrine glows. Click it, Commander, before the moon changes its mind.' },
    { id: 'quill-shrine-2', text: 'Shrine is charged. A life, a lull, or a little silver. Choose wisely, or at least quickly.' },
  ],
  bossTelegraph: [
    { id: 'quill-telegraph-1', text: "It's winding up! Mind the red circle." },
    { id: 'quill-telegraph-2', text: 'See that red ring? Anything inside it is about to have a very bad afternoon.' },
  ],
};

/** Every herald line, flattened (for generating voice files). */
export const ALL_HERALD_LINES: readonly HeraldLine[] = Object.values(HERALD_LINES).flat();
