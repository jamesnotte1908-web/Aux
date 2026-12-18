import type { Vibe } from './constants';

/** Well-known, embeddable music videos: bot picks, mock search, and album art for decoration. */
export interface LibrarySong {
  videoId: string;
  title: string;
  channel: string;
  durationSec: number;
  vibes: Vibe[];
}

export const SONGS: LibrarySong[] = [
  { videoId: 'dQw4w9WgXcQ', title: 'Never Gonna Give You Up', channel: 'Rick Astley', durationSec: 213, vibes: ['throwbacks', 'unhinged', 'love'] },
  { videoId: 'fJ9rUzIMcZQ', title: 'Bohemian Rhapsody', channel: 'Queen Official', durationSec: 359, vibes: ['throwbacks', 'unhinged'] },
  { videoId: 'OPf0YbXqDm0', title: 'Uptown Funk ft. Bruno Mars', channel: 'Mark Ronson', durationSec: 270, vibes: ['hype'] },
  { videoId: 'hTWKbfoikeg', title: 'Smells Like Teen Spirit', channel: 'Nirvana', durationSec: 301, vibes: ['anger', 'throwbacks'] },
  { videoId: 'y6Sxv-sUYtM', title: 'Happy', channel: 'Pharrell Williams', durationSec: 240, vibes: ['chill', 'hype'] },
  { videoId: '4NRXx6U8ABQ', title: 'Blinding Lights', channel: 'The Weeknd', durationSec: 262, vibes: ['hype', 'gym'] },
  { videoId: 'hT_nvWreIhg', title: 'Counting Stars', channel: 'OneRepublic', durationSec: 284, vibes: ['hype'] },
  { videoId: 'btPJPFnesV4', title: 'Eye of the Tiger', channel: 'Survivor', durationSec: 245, vibes: ['gym', 'throwbacks'] },
  { videoId: 'djV11Xbc914', title: 'Take On Me', channel: 'a-ha', durationSec: 225, vibes: ['throwbacks', 'love'] },
  { videoId: 'Zi_XLOBDo_Y', title: 'Billie Jean', channel: 'Michael Jackson', durationSec: 294, vibes: ['throwbacks', 'hype'] },
  { videoId: 'gGdGFtwCNBE', title: 'Mr. Brightside', channel: 'The Killers', durationSec: 227, vibes: ['hype', 'anger', 'throwbacks'] },
  { videoId: '7wtfhZwyrcc', title: 'Believer', channel: 'Imagine Dragons', durationSec: 217, vibes: ['gym', 'anger'] },
  { videoId: 'nfWlot6h_JM', title: 'Shake It Off', channel: 'Taylor Swift', durationSec: 242, vibes: ['hype', 'anger'] },
  { videoId: 'JGwWNGJdvx8', title: 'Shape of You', channel: 'Ed Sheeran', durationSec: 263, vibes: ['love', 'hype'] },
  { videoId: 'kJQP7kiw5Fk', title: 'Despacito ft. Daddy Yankee', channel: 'Luis Fonsi', durationSec: 282, vibes: ['hype', 'love'] },
  { videoId: '9bZkp7q19f0', title: 'Gangnam Style', channel: 'PSY', durationSec: 252, vibes: ['unhinged', 'hype'] },
  { videoId: 'YQHsXMglC9A', title: 'Hello', channel: 'Adele', durationSec: 366, vibes: ['sad'] },
  { videoId: 'ru0K8uYEZWw', title: "CAN'T STOP THE FEELING!", channel: 'Justin Timberlake', durationSec: 286, vibes: ['hype', 'chill'] },
  { videoId: 'pRpeEdMmmQ0', title: 'Waka Waka (This Time for Africa)', channel: 'Shakira', durationSec: 211, vibes: ['hype', 'throwbacks'] },
  { videoId: '60ItHLz5WEA', title: 'Faded', channel: 'Alan Walker', durationSec: 212, vibes: ['sad', 'chill'] },
  { videoId: 'hLQl3WQQoQ0', title: 'Someone Like You', channel: 'Adele', durationSec: 285, vibes: ['sad'] },
  { videoId: 'zABLecsR5UE', title: 'Someone You Loved', channel: 'Lewis Capaldi', durationSec: 189, vibes: ['sad'] },
  { videoId: '2Vv-BfVoq4g', title: 'Perfect', channel: 'Ed Sheeran', durationSec: 280, vibes: ['love'] },
  { videoId: '450p7goxZqg', title: 'All of Me', channel: 'John Legend', durationSec: 270, vibes: ['love'] },
  { videoId: 'LjhCEhWiKXk', title: 'Just The Way You Are', channel: 'Bruno Mars', durationSec: 221, vibes: ['love'] },
  { videoId: 'kXYiU_JCYtU', title: 'Numb', channel: 'Linkin Park', durationSec: 187, vibes: ['anger', 'sad'] },
  { videoId: 'eVTXPUF4Oz4', title: 'In The End', channel: 'Linkin Park', durationSec: 218, vibes: ['anger', 'throwbacks'] },
  { videoId: 'bWXazVhlyxQ', title: 'Killing In The Name', channel: 'Rage Against The Machine', durationSec: 314, vibes: ['anger', 'gym'] },
  { videoId: 'PsO6ZnUZI0g', title: 'Stronger', channel: 'Kanye West', durationSec: 312, vibes: ['gym', 'hype'] },
  { videoId: 'bEeaS6fuUoA', title: 'Lovely Day', channel: 'Bill Withers', durationSec: 254, vibes: ['chill', 'love'] },
  { videoId: '8UVNT4wvIGY', title: 'Somebody That I Used To Know', channel: 'Gotye', durationSec: 245, vibes: ['sad', 'anger'] },
  { videoId: 'k4V3Mo61fJM', title: 'Fix You', channel: 'Coldplay', durationSec: 295, vibes: ['sad'] },
  { videoId: 'dvgZkm1xWPE', title: 'Viva La Vida', channel: 'Coldplay', durationSec: 242, vibes: ['hype', 'chill'] },
  { videoId: 'q0hyYWKXF0Q', title: 'Dance Monkey', channel: 'Tones And I', durationSec: 236, vibes: ['hype', 'unhinged'] },
  { videoId: 'ZmDBbnmKpqQ', title: 'drivers license', channel: 'Olivia Rodrigo', durationSec: 287, vibes: ['sad'] },
  { videoId: 'gNi_6U5Pm_o', title: 'good 4 u', channel: 'Olivia Rodrigo', durationSec: 202, vibes: ['anger', 'gym'] },
  { videoId: 'y6120QOlsfU', title: 'Sandstorm', channel: 'Darude', durationSec: 226, vibes: ['unhinged', 'gym', 'hype'] },
  { videoId: 'HEXWRTEbj1I', title: 'What Is Love', channel: 'Haddaway', durationSec: 270, vibes: ['throwbacks', 'unhinged'] },
  { videoId: 'L_jWHffIx5E', title: 'All Star', channel: 'Smash Mouth', durationSec: 237, vibes: ['unhinged', 'throwbacks'] },
  { videoId: 'FTQbiNvZqaY', title: 'Africa', channel: 'Toto', durationSec: 275, vibes: ['throwbacks', 'chill'] },
  { videoId: '5NV6Rdv1a3I', title: 'Get Lucky ft. Pharrell Williams', channel: 'Daft Punk', durationSec: 369, vibes: ['chill', 'hype'] },
  { videoId: 'R7UrFYvl5TE', title: 'Since U Been Gone', channel: 'Kelly Clarkson', durationSec: 228, vibes: ['anger'] },
  { videoId: 'NPcyTyilmYY', title: 'You Oughta Know', channel: 'Alanis Morissette', durationSec: 249, vibes: ['anger', 'throwbacks'] },
  { videoId: 'CSvFpBOe8eY', title: 'Chop Suey!', channel: 'System Of A Down', durationSec: 210, vibes: ['anger', 'unhinged'] },
  { videoId: '4fndeDfaWCg', title: 'I Want It That Way', channel: 'Backstreet Boys', durationSec: 220, vibes: ['throwbacks', 'love'] },
  { videoId: 'C-u5WLJ9Yk4', title: '...Baby One More Time', channel: 'Britney Spears', durationSec: 237, vibes: ['throwbacks'] },
  { videoId: 'tO4dxvguQDk', title: "Don't Know Why", channel: 'Norah Jones', durationSec: 186, vibes: ['chill', 'love'] },
  { videoId: 'lWA2pjMjpBs', title: 'Diamonds', channel: 'Rihanna', durationSec: 283, vibes: ['love', 'chill'] },
  { videoId: 'IcrbM1l_BoI', title: 'Wake Me Up', channel: 'Avicii', durationSec: 273, vibes: ['hype', 'chill'] },
  { videoId: '_ovdm2yX4MA', title: 'Levels', channel: 'Avicii', durationSec: 199, vibes: ['hype', 'gym'] },
  { videoId: 'k85mRPqvMbE', title: 'Axel F', channel: 'Crazy Frog', durationSec: 222, vibes: ['unhinged'] },
  { videoId: 'tvTRZJ-4EyI', title: 'HUMBLE.', channel: 'Kendrick Lamar', durationSec: 177, vibes: ['gym', 'hype'] },
  { videoId: '-tJYN-eG1zk', title: 'We Will Rock You', channel: 'Queen Official', durationSec: 122, vibes: ['gym', 'hype'] },
  { videoId: 'v2AC41dglnM', title: 'Thunderstruck', channel: 'AC/DC', durationSec: 292, vibes: ['gym', 'anger'] },
  { videoId: 'DyDfgMOUjCI', title: 'bad guy', channel: 'Billie Eilish', durationSec: 214, vibes: ['unhinged', 'chill'] },
  { videoId: 'bpOSxM0rNPM', title: 'Do I Wanna Know?', channel: 'Arctic Monkeys', durationSec: 272, vibes: ['chill', 'love'] },
];
