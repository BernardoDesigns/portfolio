/**
 * The facade's hover lines: what each window says about its day, after the date and the count. One pool per band
 * of the day's count (see `lineBand`), so a bigger day gets a louder line. A day always says the same thing.
 */
const pools: readonly (readonly string[])[] = [
  // Band 0: an empty day.
  [
    "Taking Gus to the park",
    "Gus sat on the keyboard. I respected it.",
    "Waiting on feedback from Gus",
    "Touching grass. Reportedly green.",
    "Outside. Great resolution out there.",
    "Went looking for inspiration, found tacos",
    "Offline and thriving",
    "The Wi-Fi and I needed space",
    "Research. The Netflix kind.",
    "Git blame says: the couch",
    "Coffee machine was down. So was I.",
    "Unplugged. Tripped on the cord, actually.",
    "Figma had me all day",
    "Renaming layers. It counts spiritually.",
    "Arguing with a font",
    "Staring at one pixel",
    "Moved it 2px left. Moved it back.",
    "Kerning by hand, the old way",
    "Sketching on actual paper",
    "Sticky notes only",
    "Looking for my stylus",
    "Admiring other people's portfolios",
    "Picking a grey. There are so many.",
    "Final_final_v3 took all day",
    "White space is a design decision",
    "Negative space",
    "Rest day. Even grids need gutters.",
    "Did the work in my head",
    "Letting the ideas marinate",
    "Thinking about it really hard",
    "Compiling thoughts",
    "Naming a variable. Still deciding.",
    "In a meeting that could have been a commit",
    "Nothing to push but my luck",
    "404: commits not found",
    "Read the docs. All of them.",
    "Draft saved somewhere in my brain",
    "This square intentionally left blank",
    // Out in the world, and with the people who matter.
    "Out collecting passport stamps",
    "Window seat. No Wi-Fi. No regrets.",
    "Somewhere in a different time zone",
    "Lost in a city I can't pronounce yet",
    "The world is bigger than a viewport",
    "Learning to say thank you in a new language",
    "Watching the sun set somewhere new",
    "Got lost on purpose. Found the good stuff.",
    "Collecting stories, not commits",
    "At the family table. Seconds were mandatory.",
    "Home with family. Best standup there is.",
    "Called home. Talked for hours.",
    "Hugging people I love",
    "Long dinner with old friends",
    "Friends in town. The repo can wait.",
    "New city, old friends",
    "Making memories. They don't need a branch.",
    "Catching up with people, not tickets",
    "Writing postcards. Real ones, with stamps.",
  ],
  // Band 1: a light day, 1 to 3.
  [
    "Fixed a typo. Hero stuff.",
    "Changed a comma. Shipped it.",
    "Just a nudge",
    "Moved it 2px to the left",
    "One small tweak, big feelings",
    "Decaf day",
    "One cup in",
    "Warming up",
    "A light dusting",
    "Showed up, technically",
    "Quality over quantity, allegedly",
    "Small commit, long walk",
    "Measured twice, committed once",
    "Kept the streak alive",
    "Tiptoeing",
    // Added Dec 17, 2026, so no line shows more than a few times a year.
    "One commit. A classy one.",
    "Opened the laptop. That's the hard part.",
    "Dipped a toe in",
    "A cameo appearance",
    "Drive-by fix",
    "Left a breadcrumb for tomorrow",
    "Brief, like a good standup",
    "Small batch, artisanal",
    "Barely touched the keyboard. It noticed.",
    "Renamed one thing. Felt powerful.",
    "A polite little push",
    "Popped in, popped out",
    "Gus approved one commit, then napped",
    "Minimalism, but for effort",
    "Watered the repo",
    "Just checking it still compiles",
  ],
  // Band 2: a steady day, 4 to 10.
  [
    "Two coffees deep",
    "Found a rhythm",
    "Cruising altitude",
    "Headphones on",
    "In the pocket",
    "Steady hands",
    "Honest day's work",
    "Lunch happened at the desk",
    "The good kind of busy",
    "Solid. No notes.",
    "Momentum",
    "Gus got a normal amount of attention",
    // Added Dec 17, 2026, so no line shows more than a few times a year.
    "Chipping away",
    "A respectable pile of commits",
    "Checked things off. Felt great.",
    "Coffee stayed warm for once",
    "Brick by brick",
    "Made a list. Finished the list.",
    "Good pace, good playlist",
    "Nothing broke. Suspicious.",
    "Clocked in, locked in",
    "Designed a little, built a little",
    "Left it better than I found it",
    "The to-do list lost today",
    "Gus supervised from the windowsill",
    "Productive, with snack breaks",
    "Small wins, stacked neatly",
    "Pushed before dinner. Growth.",
  ],
  // Band 3: a busy day, 11 to 25.
  [
    "Super caffeinated",
    "Three espressos and a dream",
    "In the zone. Do not knock.",
    "Flow state achieved",
    "Forgot to eat lunch",
    "Tabs open: all of them",
    "Playlist on its third loop",
    "Ship it, then ship it again",
    "Couldn't stop, wouldn't stop",
    "Keyboard needed a cooldown",
    "Gus was ignored. He has notes.",
    "Me and the agents, cooking",
    // Added Dec 17, 2026, so no line shows more than a few times a year.
    "Standing desk went up. Stayed up.",
    "Lost track of time. Found it at 9pm.",
    "Sketched it, built it, shipped it",
    "The agents and I had a system",
    "Refactored my whole afternoon",
    "Dinner was a rumor",
    "On a roll. A cinnamon one, ideally.",
  ],
  // Band 4: the biggest days, 26 and up.
  [
    "Someone check on me",
    "Coffee was a food group",
    "The keyboard filed a complaint",
    "Git asked for a day off",
    "Did I sleep? Unclear.",
    "Pixels feared me",
    "Ran out of things to break",
    "Powered by cold brew and spite",
    "Commit messages got weird by the end",
    "Blacked out, woke up to a merged PR",
    "Had help. The help doesn't sleep.",
    "Espresso is a personality now",
    "Legally a server farm today",
    // Added Dec 17, 2026, so no line shows more than a few times a year.
    "The fans came on. Mine and the laptop's.",
    "Agents on every branch",
    "GitHub sent a wellness check",
    "One day, a week of commits",
    "Gus filed for emotional damages",
    "The diff needed a table of contents",
    "Scroll bar gave up",
    "Merged before the coffee cooled",
    "This square earned its ink",
    "Went full send",
  ],
];

/** Lines for a day of the week: [day, empty or busy, line]. Sunday is 0. */
const weekdayLines: readonly (readonly [number, "empty" | "busy", string])[] = [
  [0, "empty", "It's called a weekend. Look it up."],
  [6, "empty", "It's called a weekend. Look it up."],
  [0, "busy", "Weekend? Never heard of it."],
  [6, "busy", "Weekend? Never heard of it."],
  [1, "empty", "Monday won this round"],
  [1, "busy", "Monday never saw it coming"],
  [5, "empty", "Left early. Told no one."],
  [5, "busy", "Deployed on a Friday. Living dangerously."],
];

const DAY_MS = 86_400_000;
const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));

/**
 * A step through a pool that shares no factor with its size, so walking the days visits every line before one
 * repeats, and neither the next day nor the same day a week later lands on the same line.
 */
function stride(size: number): number {
  let step = Math.max(1, Math.round(size * 0.618));
  while (gcd(step, size) !== 1 || (7 * step) % size === 0) step += 1;
  return step;
}

/** A holiday has its own line, whatever the count, except Halloween's, which is about a blank window. */
function holidayLine(date: Date, level: number): string | undefined {
  const month = date.getUTCMonth();
  const day = date.getUTCDate();
  if (month === 0 && day === 1) return "Resolution: more commits. Starting tomorrow.";
  if (month === 11 && day === 25) return "Santa handles deploys today";
  if (month === 9 && day === 31 && level === 0) return "Scariest thing here is the blank square";
  // Thanksgiving: the fourth Thursday of November.
  if (month === 10 && date.getUTCDay() === 4 && day >= 22 && day <= 28) return "Committed to the stuffing";
  return undefined;
}

/**
 * Which pool a day's line comes from, by its plain count: 0, 1 to 3, 4 to 10, 11 to 25, 26 and up. Not the ink
 * level (Bernardo, Dec 17, 2026): GitHub's shades are relative to the busiest day, so most active days sit at its
 * level 1 and would wear out one pool while the louder lines never showed. The joke follows the number.
 */
export function lineBand(count: number): number {
  return count <= 0 ? 0 : count <= 3 ? 1 : count <= 10 ? 2 : count <= 25 ? 3 : 4;
}

/**
 * The line for one day. `iso` is YYYY-MM-DD and `level` is the day's line band, 0 to 4. A holiday comes first;
 * about one matching day in four takes its day-of-the-week line; every other day takes the next line of its level's pool.
 */
export function facadeLine(iso: string, level: number): string {
  const date = new Date(iso);
  const dayNumber = Math.floor(date.getTime() / DAY_MS);
  const holiday = holidayLine(date, level);
  if (holiday) return holiday;
  const weekday = date.getUTCDay();
  const mood = level === 0 ? "empty" : level >= 3 ? "busy" : undefined;
  const ofTheDay = weekdayLines.find(([day, when]) => day === weekday && when === mood);
  if (ofTheDay && (Math.floor(dayNumber / 7) + weekday) % 4 === 0) return ofTheDay[2];
  const pool = pools[Math.min(Math.max(level, 0), pools.length - 1)];
  return pool[(dayNumber * stride(pool.length)) % pool.length];
}

/** Every line the facade can say, for the tests. */
export const facadeLines: readonly string[] = [
  ...pools.flat(),
  ...new Set(weekdayLines.map(([, , line]) => line)),
  "Resolution: more commits. Starting tomorrow.",
  "Santa handles deploys today",
  "Scariest thing here is the blank square",
  "Committed to the stuffing",
];
