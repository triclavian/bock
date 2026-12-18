// Rotating chicken jokes for The Bock Stops Here tooltips.
// Show the real help text as-is, then one joke underneath as a small italic line.
// nextJoke(key) shuffles the pool and won't repeat a joke until all 20 have been shown.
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

  // Dashboard bottleneck banner: "Shipping limited"
  // Today: `${x} eggs / h can't catch a ride. The backyard is getting crowded.`
  // Use:   `${x} eggs / h can't catch a ride. ${nextJoke("shippingLimited")}`
  shippingLimited: [
    "The backyard is getting crowded.",
    "The hens are lapping the trucks.",
    "More eggs than wheels.",
    "Somebody call a bigger truck.",
    "The loading dock is a scramble.",
    "The eggs are hitchhiking.",
    "Rush hour at the coop.",
    'The hens lay faster than you can say "hyperloop."',
    "Time to upgrade the fleet.",
    "Every truck is spoken for.",
    "Standing room only on the trucks.",
    "Overbooked, like an egg-conomy flight.",
    "The hens did their part. Your move, trucks.",
    "The hens are working overtime. The trucks are not.",
    "The eggs are lined up at the curb.",
    "Hens: 1. Trucks: 0.",
    "All dressed up and nowhere to go.",
    "The eggs missed the bus.",
    "Less supply chain, more supply clog.",
    "The eggs are piling up like laundry.",
  ],

  // Dashboard bottleneck banner: "Habitats full"
  // Today: "No vacancies in the hen hotel. Delivery is limited by laying."
  // Use:   `${nextJoke("habitatsFull")} Delivery is limited by laying.`
  habitatsFull: [
    "No vacancies in the hen hotel.",
    "The coop is at capacity.",
    "Waitlist only at the henhouse.",
    "Every perch is taken.",
    "The hens are packed like a carton.",
    "Full house. Literally.",
    "The roost is fully booked.",
    "Sorry, the nest is full.",
    "Not one more chick fits.",
    "Max occupancy reached. The fire marshal is a rooster.",
    "The hens have run out of wing room.",
    "It's a sellout crowd in the coop.",
    "Too many chickens, not enough coop.",
    "Wall-to-wall feathers.",
    "Stuffed to the rafters.",
    "The henhouse is hen-tirely full.",
    "The neighbors are complaining about the clucking.",
    "Shoulder to shoulder, beak to beak.",
    "The chicken count has hit the ceiling.",
    "Bigger habs, or bust.",
  ],

  // Dashboard bottleneck banner: "Laying limited"
  // Today: `The trucks have room for ${x} more eggs / h. Your move, chickens.`
  // Use:   `The trucks have room for ${x} more eggs / h. ${nextJoke("layingLimited")}`
  layingLimited: [
    "Your move, chickens.",
    "The trucks are idling.",
    "Lay it on us, hens.",
    "The drivers are on a coffee break.",
    "Cargo space available. Eggs not included.",
    "The fleet is ready when the flock is.",
    "Hens, the trucks are waiting.",
    "Plenty of trucks. Not enough clucks.",
    "The trucks are honking politely.",
    "All aboard, whenever you're ready, eggs.",
    "More hens, please.",
    "The trucks are bored. Feed them eggs.",
    "The bottleneck has feathers.",
    "Time to hatch some reinforcements.",
    "Shipping is ready. Laying is fashionably late.",
    "The trucks are leaving half-empty.",
    "The drivers are twiddling their thumbs.",
    "The hens owe the trucks some eggs.",
    "The egg is in the hens' court.",
    "Drivers report suspiciously light loads.",
  ],

  // Team production → Contract rules, when there are no modifiers
  // Today: "Standard rules. No plot twists."
  // Use:   `Standard rules. ${nextJoke("contractStandardRules")}`
  contractStandardRules: [
    "No plot twists.",
    "No curveballs.",
    "Just eggs and deadlines.",
    "What you see is what you lay.",
    "Plain and simple, like a hard-boiled egg.",
    "Plain vanilla. Well, plain egg.",
    "No fine print.",
    "No tricks, just chicks.",
    "Nothing up our sleeves. Chickens don't have sleeves.",
    "No surprises in this carton.",
    "By the book. The egg book.",
    "Business as usual on the farm.",
    "Nothing fowl here.",
    "No modifiers, no mischief.",
    "The classic recipe. No secret ingredients.",
    "No hidden yolks.",
    "Sunny side up, as usual.",
    "Just lay and deliver.",
    "Easy rules. Hard work.",
    "Nothing scrambled about it.",
  ],

  // Footer "Units ⓘ" tooltip: "Number shortcuts · Small → big · each step ×1,000"
  numberUnits: [
    "Hens can't count past three. We went to 10⁹⁰.",
    "From a few eggs to a few novemvigintillion.",
    "Egg-sponential growth, explained.",
    "Only ten zeros short of a googol.",
    "Capital Q or little q? It matters. A lot.",
    "Mixing up s and S is a thousand-fold fowl-up.",
    "Abbreviations: because 90 zeros won't fit on an egg.",
    "More zeros than a hen has feathers.",
    "Read top to bottom: small, big, ridiculous.",
    'Where "a lot of eggs" gets specific.',
    "Count your chickens. You'll need these.",
    "One egg at a time, a thousand times over.",
    "The chickens did the math. We double-checked.",
    "Your cheat sheet for counting the uncountable.",
    "Zero, zero, zero… the hens are getting dizzy.",
    "Small eggs, big numbers.",
    "Every step is ×1,000. The hens don't do anything halfway.",
    "Bigger than any henhouse has ever counted.",
    "Thousand, million, billion… then things get weird.",
    "Vigintillions: for when quadrillions feel small.",
  ],

  // "Can craft N" craft tooltip (inventory rows, artifact cards, stones)
  craftTip: [
    "Some assembly required.",
    "Hen-made, with love.",
    "DIY: Do It Yolkself.",
    "Crafting: where commons go to become legends.",
    "The odds say Normal. The heart says Legendary.",
    "From chicken scratch to masterpiece.",
    "Cluck, craft, repeat.",
    "Arts and crafts, chicken edition.",
    "Feeling crafty?",
    "The workshop is open.",
    "A little glue, a lot of feathers.",
    "Crafty chickens make better artifacts.",
    "Your inventory called. It wants an upgrade.",
    "Fingers crossed for Legendary. Hens can't cross anything.",
    "Smash some commons, see what happens.",
    "The forge is hot. The hens are ready.",
    "Hatch something new.",
    "Turn your pile of parts into a pile of pride.",
    "Upcycling, egg style.",
    "Three commons walk into a forge…",
  ],

  // Co-op table → Shipped cell → "Team contribution" tooltip (shows on every teammate's row,
  // so these stay positive and never single anyone out)
  teamContribution: [
    "MVP: Most Valuable Poultry.",
    "Your slice of the omelet.",
    "Your share of the carton.",
    "Teamwork, quantified.",
    "Pulling your weight, one egg at a time.",
    "Every egg counts.",
    "Not all heroes wear capes. Some wear feathers.",
    "All for one, and one for the omelet.",
    "Credit where credit is due, in eggs.",
    "A hen's work is never done.",
    "The coop's scoreboard.",
    "Bragging rights, measured in eggs.",
    "Eggs delivered, receipts provided.",
    "Laying the groundwork for a win.",
    "Co-op math: your eggs + their eggs = done.",
    "The whole flock is in on this.",
    "Team player, by the numbers.",
    "Doing your part for the flock.",
    "The flock appreciates you.",
    "Eggs out the door, points on the board.",
  ],

  // Co-op table → EB cell → "Earnings bonus" tooltip (Soul eggs / Prophecy eggs / Truth eggs)
  earningsBonus: [
    "EB: Eggs, Boosted.",
    "Prophecy eggs: they knew this would happen.",
    "Truth eggs don't lie.",
    "Prophecy says: more eggs.",
    "All your eggs in one number.",
    "Your farm's résumé, in one line.",
    "A farmer's report card.",
    "It's not bragging if it's math.",
    "Three kinds of eggs walk into a bonus…",
    "Like a raise, but for hens.",
    "The number your farm brags about at parties.",
    "Your hens' street cred.",
    "Soul food for your farm.",
    "Big number energy.",
    "Your hens' combined karma.",
    "Rank up, cluck loud.",
    "Soul eggs: no actual souls involved.",
    "Every soul egg counts. Literally, it's in the formula.",
    "Compound interest, chicken style.",
    "Spiritual eggs, very material gains.",
  ],

  // Empty states: "GE history begins with your next update" / "Progress appears after your second snapshot"
  // Written to work under either message.
  emptyHistory: [
    "Good things come to those who wait. Ask any egg.",
    "Patience: the first stage of incubation.",
    "Your chart is still in the egg.",
    "Incubating. Check back soon.",
    "A watched egg never hatches.",
    "Rome wasn't built in a day. Neither was a chicken.",
    "Sitting on it, like a good hen.",
    "Every graph starts as an egg.",
    "Under construction. The foreman is a hen.",
    "The data's in the nest.",
    "Nothing to see yet but a very determined hen.",
    "Coming soon to a coop near you.",
    "The chicks are still in their shells.",
    "Hold your horses. Or your hens.",
    "Keep calm and cluck on.",
    "History is being laid as we speak.",
    "Too early to count your chickens.",
    "Blank for now. Egg-citing later.",
    "Your future chart says hi.",
    "The rooster hasn't crowed on this one yet.",
  ],

  // Artifact card → "Stone setting fees · Per stone in this artifact" tooltip
  stoneFees: [
    "Leave no stone unset.",
    "Sticks and stones cost golden eggs.",
    "Set in stone: these fees.",
    "Not exactly rock-bottom prices.",
    "The Stone Age was cheaper.",
    'We don\'t say "two birds, one stone" around here.',
    "Chickens love shiny things. Wallets don't.",
    "Bling has a price.",
    "Bedazzle responsibly.",
    "Your artifact is getting a glow-up.",
    "Fancy rocks, fancy fees.",
    "Rocks: surprisingly expensive.",
    "Stone-cold costs.",
    "The jeweler is a chicken. She charges in golden eggs.",
    "A rolling stone gathers no golden eggs.",
    "Sparkle has a surcharge.",
    "Rock-solid investment.",
    "Every socket deserves a stone. Every stone sends a bill.",
    "Gilding the egg.",
    "Accessorize wisely.",
  ],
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
