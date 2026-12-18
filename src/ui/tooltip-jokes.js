// Rotating chicken jokes for The Bock Stops Here tooltips.
// Show the real help text as-is, then one joke underneath as a small italic line.
// nextJoke(key) shuffles the pool and won't repeat a joke until all 20 have been shown.
import { MORE_TOOLTIP_JOKES } from "./tooltip-jokes-round2.js";

export const TOOLTIP_JOKES = {
  // "Track my progress" ⓘ
  // "Save progress and check your game save daily. Uncheck to delete your Egg ID and all saved history."
  trackProgress: [
    "We check in daily. Think of it as a chicken check.",
    "Daily check-ins, no egg-sceptions.",
    "We sit on your data like a hen on a nest.",
    "Your nest egg, counted daily.",
    "We only count chickens after they hatch. Daily.",
    "Up with the rooster so you don't have to be.",
    "Brooding over your stats, professionally.",
    "Fresh progress daily. Like eggs, but sturdier.",
    "We keep a close peck on things.",
    "Tracking your farm one egg at a time.",
    "The pecking order, updated daily.",
    "A daily cluck-in on your farm.",
    "Coop-dates delivered daily.",
    "Free-range progress, carefully fenced.",
    "Hatching a new data point every day.",
    "Hindsight is 20/20. Hen-sight is a line chart.",
    "Like a diary, but for your hens.",
    "Every day is egg-xamination day.",
    "Don't chicken out on tracking.",
    "Unchecking is no yolk. It really deletes everything.",
  ],

  // Egg, Inc. ID / Find ID
  // "Settings → Privacy & Data. Copy the ID starting with EI, followed by 16 digits."
  eggId: [
    "E-I-E-I-O? Just the EI, then 16 digits.",
    "Every chicken gets a leg band. This is yours.",
    "Nest-ed under Settings → Privacy & Data.",
    "Peck around in Settings → Privacy & Data.",
    "Scratch around in Settings. It's in there.",
    "EI plus 16 digits. No yolk.",
    "Your farm's egg-dentification number.",
    "Your farm's poultry passport.",
    "Even roosters need a username.",
    "No ID, no entry to the coop.",
    "Copy carefully. A typo here is fowl play.",
    "Don't scramble the digits.",
    "Easier to find than which came first.",
    "Chickens don't carry wallets. This is their ID card.",
    'EI, as in "Eggs, Incoming."',
    "Your farm's eggs-act address.",
    "Sixteen digits. Hens don't count that high.",
    "Hatch a plan: Settings, then Privacy & Data.",
    "Copy, paste, cock-a-doodle-done.",
    "Starts with EI. Ends with egg-cellent stats.",
  ],

  // Contract connection
  // "Shares your Egg ID and co-op code with the community tracker."
  contractConnection: [
    "Birds of a feather track together.",
    "It takes a village. Or at least a coop.",
    "Co-op: like a coop, but with a hyphen and a deadline.",
    "Join the flock.",
    "Flocking together, officially.",
    "Teamwork makes the egg dream work.",
    "No hen is an island.",
    "Like a neighborhood watch, but for hens.",
    "Go ahead, put your eggs in everyone's basket.",
    "Strength in numbers. Numbers in eggs.",
    "Many wings make light work.",
    "You scratch my back, I'll scratch the dirt.",
    "Ruling the roost is better with company.",
    "Your co-op mates will be egg-static.",
    "Peer review, but make it poultry.",
    "A group project where everybody lays.",
    "Clucks well with others.",
    "The more hens, the merrier.",
    "Your co-op code, now with a bigger coop.",
    "Let your co-op code roam free-range.",
  ],

  // Require deflector / Path of Virtue drone assumption
  // "Assumes drone artifacts work on PoV like on the home farm. PoV drop sizes are unknown."
  povDroneAssumption: [
    "We're winging it here. Responsibly.",
    "Drop sizes unknown. Best guess: egg-shaped.",
    "When you assume, you make an egg out of you and me.",
    "Virtue-ally certain. Not actually certain.",
    "Honesty is a virtue. Honestly? No idea.",
    "The drones aren't talking.",
    "A bigger mystery than which came first.",
    "Know the drop sizes? Cluck at us.",
    "Scientists are on it. The chickens aren't helping.",
    "If it flies like a drone and drops like a drone…",
    "The data hasn't hatched yet.",
    "Pending further egg-speriments.",
    "Some facts are still in the shell.",
    "Your mileage may vary. Your eggage, too.",
    "We'd tell you the drop sizes, but the drones flew the coop.",
    "Hard-boiled facts are hard to find out here.",
    "An educated guess. Our chickens went to college.",
    "Don't count your drops before they hatch.",
    "The real Path of Virtue was the guesses we made along the way.",
    "Drones gonna drone.",
  ],

  // Your shift budget
  // "Assumes no SE are added."
  shiftBudget: [
    "Shift happens. Budget accordingly.",
    "A bird in the hand is worth two in the shift.",
    "Fiscal poultry at its finest.",
    "Lay within your means.",
    "Cheep thrills only.",
    "A soul-ber assessment.",
    "A penny saved is a soul egg earned.",
    "Don't shell out more than you've got.",
    "Count your eggs before you shift.",
    "Think it over easy before you shift.",
    "No new soul eggs, no egg-stra credit.",
    "Nest egg planning, but for your soul.",
    "Soul-searching, quantified.",
    "Your soul is priceless. Your soul eggs are not.",
    "The most fiscally responsible thing a chicken has ever done.",
    "Shift work: no overtime for hens.",
    "Shifting gears, not adding eggs.",
    "Budget your eggs. Don't scramble your savings.",
    "Spend like a chicken: one peck at a time.",
    "Every egg accounted for. The accountant is a hen.",
  ],

  // "Delete all history?" dialog. Keep the bold "This cannot be undone." warning as-is;
  // these jokes back up the warning instead of making light of it.
  deleteHistory: [
    "You can't unscramble an egg.",
    "Humpty Dumpty can confirm: no putting it back together.",
    "Once it's cracked, it's cracked.",
    "Measure twice, crack once.",
    "Your data will fly the coop. Permanently.",
    "It's okay to chicken out. That's what Cancel is for.",
    "This is an egg-sit with no re-entry.",
    "Last call before the omelet.",
    "Clean slate. Empty nest.",
    "No take-backs. No shell-backs.",
    "Scrambled forever.",
    "Fried. Not over easy. Over, period.",
    "Gone the way of the dodo. Also a bird.",
    "Even the rooster can't wake this data back up.",
    "There's no hatching it back.",
    "You can't put the feathers back on.",
    "Gone faster than a chicken crossing the road.",
    "A fowl move if you didn't mean it.",
    "Empty nest syndrome, incoming.",
    "Misclick? No yolk. Hit Cancel.",
  ],

  // Inventory legend: "Identical artifacts combined · ✓ In set"
  inSet: [
    "Hen-picked for your set.",
    "Made the cut. Made the coop.",
    "Part of the flock.",
    "Duplicates combined, like a double-yolker.",
    "Game, set, cluck.",
    "In the set, in the nest.",
    "These artifacts rule the roost.",
    "The starting lineup.",
    "Duplicates stacked like an egg carton.",
    "Your all-star roster.",
    "Picked first in gym class.",
    "Copies combined. No clones were harmed.",
    "Suited up and egg-quipped.",
    "Ready to roost.",
    "Cream of the crop. (The chicken kind of crop.)",
    "Matching set, like a dozen eggs.",
    "Checked, matched, and hatched.",
    "Clucking good picks.",
    "Spring chickens need not apply.",
    "Front of the flock.",
  ],
  ...MORE_TOOLTIP_JOKES,
};

// Shuffle-bag picker: every joke shows once per cycle, and a new cycle
// never starts with the joke that just ended the last one.
const bags = {};
const last = {};

export function nextJoke(key) {
  const pool = TOOLTIP_JOKES[key];
  if (
    !Object.hasOwn(TOOLTIP_JOKES, key) ||
    !Array.isArray(pool) ||
    pool.length === 0
  )
    return "";
  if (!bags[key] || bags[key].length === 0) {
    const bag = [...pool];
    for (let i = bag.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [bag[i], bag[j]] = [bag[j], bag[i]];
    }
    if (bag.length > 1 && bag[bag.length - 1] === last[key]) {
      [bag[0], bag[bag.length - 1]] = [bag[bag.length - 1], bag[0]];
    }
    bags[key] = bag;
  }
  last[key] = bags[key].pop();
  return last[key];
}
