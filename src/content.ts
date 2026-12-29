export interface MemoryItem {
  id: string;
  /** Optional filename inside `public/photos/` (e.g. "memory-1.jpg"). Leave omitted for a placeholder card. */
  image?: string;
  date: string;
  caption: string;
}

export const wishContent = {
  year: '2027',
  herName: 'Rakhi',
  yourName: 'Yours Always', // Replace with your name
  introButton: 'Open',
  heroEyebrow: 'Cheers to us',
  headline: 'Happy New Year',
  subtitle: 'Every moment of the last year was brighter because of you.',
  shortNote:
    'Here is to more laughter, late-night talks, tiny adventures, and quiet mornings together in 2027.',
  skyTapHint: 'Tap the sky for fireworks',
  memoriesHeading: 'Our little moments',
  memoriesHint: 'Swipe for memories',
  closingLine: 'Thank you for being my favorite part of every year.',
  replayButton: 'Launch more fireworks',
  memories: [
    {
      id: 'm1',
      date: 'Memory 01',
      caption: 'Add a favorite photo & note in src/content.ts',
    },
    {
      id: 'm2',
      date: 'Memory 02',
      caption: 'Drop images into public/photos/ anytime',
    },
    {
      id: 'm3',
      date: 'Memory 03',
      caption: 'A moment that still makes me smile',
    },
    {
      id: 'm4',
      date: 'Memory 04',
      caption: 'The first of many new memories in 2027',
    },
  ] satisfies MemoryItem[],
};
