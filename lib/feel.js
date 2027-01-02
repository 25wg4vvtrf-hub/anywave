// Turns what someone typed into moods, and moods into a long list of songs. Everything happens in the browser.
import { MOODS } from './moods.js';
import { EVERYDAY } from './everyday.js';
export { MOODS };
export const moodOf = new Map(MOODS.map((m) => [m.id, m]));
// Kinds of music and times. With a mood next to them they say which songs of that mood are wanted.
export const STYLE = new Set('phonk lofi 2010s 2000s 90s 80s 70s oldies anime kpop latin mexican country hiphop ragerap drill rnb soul rock metal emo indie jazz classical afro reggae edm christmas kids'.split(' '));
// More ways to say the same moods.
const MORE = {
  happy: 'after finals|finals are over|done with finals|last exam|summer break starts|feliz|felicidad|alegre|alegria|contento|contenta|ecstatic|elated|overjoyed|thrilled|jolly|merry|chipper|peppy|bubbly|playful|lighthearted|carefree|optimistic|hopeful day|blissful|bliss|radiant|grinning|laughing|laugh|laughter|jumping for joy|over the moon|on cloud nine|cloud 9|pleased|satisfied|fantastic|awesome|amazing|great|good news|passed my test|passed my exam|got the job|i won|we won|im so happy|rejoice|dopamine|serotonin',
  sad: 'depresed|depresion|depressd|triste|tristeza|llorar|llorando|me siento mal|it’s so over|its so over|it’s over|cooked|i’m cooked|we’re cooked|im so cooked|sorrowful|heartache|glum|down|sadder|saddest|weep*|weeping|crushed|devastat*|devastated|wrecked|destroyed inside|dying inside|suffering|suffer|agony|despair|tragic|tragedy|failed my test|failed my exam|got fired|lost my job|hate my life|hate myself|worthless|useless|not okay|not ok|im not okay|falling apart|breaking down|break down|breakdown|moping|mope|wallow*|doom|bleak|sombre|somber',
  rage: 'enojado|enojada|coraje|ragebaited|irate|outraged|fuming|enraged|heated|seething|mad at|bitter|resent*|hostile|violent|aggressive|aggression|explode|explosive|explosion|break stuff|throw hands|boiling|pmo|pisses me off|sick of|rage quit|road rage|stupid people|destroy|destruction|betrayed me|screw you|screw them|f you|fuck*|fuck you',
  hype: 'so exited|im exited|exited for|hipe|hyp|hyped up|we’re so back|we are so back|so back|its a banger|ya tu sabes|perrear|hypest|hypeee|energize*|energized|wild|insane|crazy|electric|explosive energy|intense|fired up|psyched|buzzing|rowdy|jump around|go off|went off|popping off|popping|bouncy|bounce|bop|bops|slaps|slapper|loud|blasting|blast|vibrant|powerful edit|mic drop|big energy|caffeine|sugar rush|red bull|monster energy|bouncing off the walls|go hard or go home|ate and left no crumbs',
  calm: 'peace of mind|nervous system|panic over|tranquility|zen|meditat*|meditate|meditation|yoga|stretching|mindful*|collected|composed|at ease|ease|settle down|unwinding|decompress|slow down|slow|patience|patient|self care|self-care|skincare|recharge|me time|alone time|rough week|long week|tired after work|quiet night|overstimulated|headache|pregnancy',
  anxious: 'cringe|embarrass*|embarrassed|humiliat*|i’m scared|nerves|tense|tension|jittery|shaky|insecure|insecurity|doubt*|self doubt|uncertain|terrified|petrified|freaking out|freak out|freaked out|heart racing|presentation|first day|first day of school|new job|dentist|social anxiety|awkward|stage fright|waiting for results|job interview tomorrow',
  love: 'amor|enamorad*|enamorado|enamorada|te amo|te quiero|novia|novio|loving|obsessed|obsession|smitten|infatuat*|infatuated|devoted|devotion|passion*|passionate|tender|tenderness|dear|darling|baby|babe|honey|bae|beloved|forever with you|the one|my person|i love you|love you|love her|love him|loves me|so in love|head over heels|made for each other|power couple',
  lonely: 'solitude|solitary|abandoned|abandon*|left behind|forgotten|unwanted|no one to talk to|nobody texts me|single on valentine’s day|lonesome|excluded|third wheel|empty house|eating alone|home alone|solo',
  villain: 'wicked|vengeful|vengeance|scheming|mastermind|destroy them|savage|cruel|manipulat*|assassin|mafia|mob boss|hitman|killer|kill|murder|blood|bloody|shadow|shadows|demon*|devil|hell|satan|bad|badman|lethal|deadly|poison|plotting|secret plan|burn it all down|burn it down|femme fatale|anti hero|ominous|menacing|dark fantasy',
  aura: 'let him cook|let me cook|he’s him|clutch gene|built different|different breed|lone wolf|calculated|composed walk|walk in like i own the place|own the place|walking in slow motion|stoic|silent|intimidat*|intimidating|swagger|swag|drip|drippy|ice in my veins|unbothered|unfazed|poker face|boss walk|walking in late|main event|untouchable|goat|the goat|clean edit|suit and tie|walking away from a|dont look back|don’t look back|sunglasses|james bond|spy|secret agent',
  main: 'plot twist|opening credits|end credits|credits roll|montage of my life|coming of age movie|staring out the window|big city|city|skyline|subway|walking in the rain with headphones|headphones on|headphones in|romanticize my life|romanticizing|new city|pinterest|aesthetic',
  confident: 'petty|my ex just got engaged|my ex got engaged|my ex is getting married|my ex sees me|ex regrets|glow up|proud|pride in myself|attractive|gorgeous|beautiful|pretty|hot|hottie|bad bitch|badbitch|bougie|bossed up|boss up|dressed up|getting ready|get ready|getting ready to go out|grwm|makeup|new outfit|outfit|new haircut|sassy|sass|attitude|diva|iconic|icon|star|superstar|ego|bold|courage|courageous|brave|bravery|fearless|too good for him|too good for her|know my worth|worth',
  motivated: 'job interview|interview|championship|champion|champions|win the|ambition|ambitious|persever*|persistence|resilien*|resilient|fighter|survivor|survive|rise|rising|climb|achieve*|achievement|accomplish*|victory|victorious|triumph*|focus on me|work harder|hard work|no excuses|get up|one more rep|become better|better myself|be better|better version of myself|level up|starting a business|entrepreneur|first place|going for it|believe in myself|believe',
  chill: 'dont want to go to work|don’t want to go to work|calling in sick|skip work|tranquilo|tranquila|relajad*|chilled|chiller|relaxed evening|breezy|breeze|smoking|smoke|hookah|patio|balcony|hammock|sunday|slow sunday|day off|nothing planned|couch|on the couch|weekend at home|no plans|low energy|unbothered day|vibey|good company|aux',
  comfort: 'reassur*|safe|safety|kind|kindness|care|therapy|therapist|better days|feel better|make me feel better|lift me up|pick me up|get through|getting through|get through this|strength to go on|you got this|one day at a time|survived|cancer|diagnos*|injury|injured|cold and flu|flu|fever',
  dreamy: 'daydream*|daydreaming|wonder|wondrous|mystical|mystic|whimsical|whimsy|weightless|flying|fly|clouds above|stardust|northern lights|aurora|mushrooms|lsd|lucid|hypnotic|hypnoti*|mesmeri*|moody|atmospheric|ambient|misty|glitter|unreal|alien*|astronaut|planet|mars|floating in space|floating through space',
  bored: 'amuse*|comedy|hilarious|joke|jokes|weird|strange|eccentric|brain empty|no thoughts|head empty|goblin|goblin mode|raccoon|gremlin|hamster|dancing alone in my room|clowning|clown|circus|skibidi|ohio|six seven|67|6 7|rizzler|npc',
  epic: 'grand|majestic|massive|powerful orchestra|fate|quest|journey|hero’s journey|heros journey|hobbit|star wars|marvel|avengers|harry potter|saving the world|save the world|fight to the death|last battle|emperor|king|kingdom|throne|gods|greek gods|titan|samurai|ninja|pirate*|rome|roman|sparta*',
  grief: 'heartbroken over losing|losing someone|lost someone|lost a friend|lost a loved one|gone too soon|miss him in heaven|anniversary of his death|anniversary of her death|angel in heaven|put my dog down|put down my dog|put my cat down|ashes|casket|widow*|suicide loss|memory of',
  bittersweet: 'nostalgic but sad|last night in this house|moving out|moving to a new city|move out|retire*|retirement|empty nest|change|changes|changing|transition in life|crossroads|uncertain future|future|reflect*|reflective|reflecting|contemplat*|pensive|thoughtful|deep|deep thoughts|deep thinking|thinking|philosoph*|wistful|melancholic|time|too late|second chance|mistake*|made a mistake|messed up|i’m sorry|im sorry|divided|unsure|torn|conflicted|mixed feelings|mixed emotions|disappoint*|backstab*|backstabbed|liar|lied|lies|lied to|jealous of',
  missing: 'te extraño|te extrano|extrañar|never coming back|not coming back|isn’t coming back|ain’t coming back|gone forever|deployed|deployment|navy|military wife|moved away|left town|he moved|she moved|need you|need you back|want you back|want him back|want her back|get back together|get back with|still love|still in love|can’t forget|cant forget|memories of us|reminds me of you|old photos of us',
  heartbreak: 'desamor|corazon roto|corazón roto|traicion|despecho|dolor|heart broken|broken hearted|brokenhearted|she left me|he left me|left on read|blocked me|moved on without me|seeing someone else|with someone else|divorced|split up|ended things|end of a relationship|end things|loveless|one sided|one-sided|heart hurts|played me|betrayed by|cheater|stood up',
  party: 'de fiesta|pari|parranda|turn up with friends|wasted|hammered|lets party|club night|cocktail party|bar|bar crawl|bar hopping|karaoke night|block party|tailgate|mardi gras|cinco de mayo|4th of july|fourth of july|new years|countdown|margarita*|vodka|rager|function|the function|dj set|prom|homecoming|hoco|house warming',
  friends: 'group chat|chosen family|childhood friend|childhood best friend|going out with friends|trust|brothers|sisters|reunited|road trip with friends|my people|the boys|the girls|hanging out with friends|friend group',
  walking: 'touching grass|sunny walk|fresh air|outside time|strolling|wander*|wandering|park|trail|waterfall|river|bloom*|blossom*|bees|birds|bird|green|meadow|farm walk|dog walk|puppy|dog|cat|kitten|horseback|fishing|hunting',
  morning: 'alarm|snooze button|first coffee|new day|sun is up|getting up|up early|waking|tuesday|wednesday|thursday|school bus|carpool|drive to work|driving to work|drive to school|driving to school|before school|before work',
  roadtrip: 'on the road|hit the road|road|gas station|van life|backpack*|passport|europe|cross country|flying home|first flight|going places|leaving town|run away|running away|escape|getaway|jeep|convertible|top down',
  sexy: 'seductive|sensuality|kinky|kink|foreplay|hookup|hook up|aroused|erotic|naughty|body rolls|massage oil|candle lit|candlelit|lingerie|sex|sexual|late night with her|late night with him|passionate night|booty call',
  throwback: 'takes me back|take me back|yearbook|old|elementary school|blockbuster|ipod|cd player|mixtape|tape|cassette|recess|when life was simple|simpler times|simple times|reminds me of childhood|reminds me of high school|2009|back then|younger',
  rich: 'boujee|bag|secure the bag|get money|getting money|make money|making money|ceo|new car|bought a house|new house|first paycheck|lottery|gold|diamond*|champagne|penthouse|rolex|gucci|dubai|monaco|f1|formula 1|ceo mindset',
  rain: 'lluvia|lloviendo|pouring|downpour|puddle*|lightning|hurricane|windy|wind|overcast|gray|grey|dreary|cold and rainy|rainy night|rainy night drive|rain at night|lights went out|power outage',
  halloween: 'haunt*|evil clown|cemetery at night|graveyard|skeleton*|skull|werewolf|frankenstein|wednesday addams|addams family|spooky season|costume|costume party|october 31|cult|possessed|exorcist|paranormal|horror movie|slasher|stranger|weird noises',
  sports: 'touchdown|slam dunk|dunk|home run|goal|scoring|championship game|state championship|walk up song|walkup song|walk-up song|knockout|ko|victory lap|marching band|halftime|coach|varsity|gymnastics|dance team|ready to fight|fight night|swim meet|golf|golfing|pickleball|bowling|nascar',
  gaming: 'gamer rage|boss battle|elden ring|dark souls|lobby|aim|sniper|sniping|battle royale|gaming setup|lan party|pokemon|mario|zelda|sonic|nintendo|apex|overwatch|rocket league|respawn|final circle|victory royale|lvl|pvp|among us',
  study: 'revision|revising|assignment|project|paper due|homework late|all nighter|all-nighter|pull an all nighter|locked in studying|math|science|thesis|sat|lsat|bar exam|med school|nursing school|zoom|spreadsheet*|emails|desk|typing|journal*|journaling|concentrating|adhd|brown noise|white noise',
  cleaning: 'scrub*|deep clean|spring cleaning|messy room|messy|folding clothes|declutter*|organize|organise|house chores|sweep*|dusting|paint the house|diy|home improvement|garage|moving boxes|packing|pack|unpack*',
  cooking: 'chopping|recipe|pizza|taco*|tacos|pasta|sushi|bbq ribs|soul food|family dinner|date night dinner|meal prep|cookies|pancakes|snack*|potluck|hosting|guests over|having people over',
  summer: 'this summer|verano|playa|hot|heatwave|heat wave|sunburn|sundress|tan|tanning|lemonade|slip n slide|water park|waterpark|theme park|fair|carnival|ferris wheel|fireworks|firefly|fireflies|bonfire night|camp|summer camp|summer love|summer fling|summer break|spring break|cancun|miami|california|la|los angeles|malibu',
  worship: 'christianity|catholic|baptist|saved by grace|grace|amen|hallelujah|testimony|ministry|choir|miracle*|trust god|trust in god|talk to god|closer to god|scripture|devotional|angels|angel|sermon|baptis*|thank you god|thanks to god|thanksgiving to god',
  wedding: 'honeymoon|getting engaged|bridal|bridal shower|bridesmaid*|aisle|vow|elope*|newlywed*|marriage proposal|i do|in laws|wedding anniversary|golden anniversary',
  family: 'my dad|my mom|my mother|my father|parent|grandkids|grandchild*|my son|my daughter|baby shower|becoming a dad|becoming a mom|new mom|new dad|single mom|single dad|siblings|twins|family game night|my babies|raising kids',
  indie: 'artist|poetry|poem|poet|bookstore|bookshop|record store|bicycle|bike|flea market|daisies|overalls|vans|converse|mixtape for a crush|nerd|nerdy|awkward kid|offbeat|underground|underrated|hidden gem*',
  protest: 'march|marching|fight for|fight for our rights|civil rights|union|strike|corrupt politicians|system|the system|vote|voting|election|anti war|climate|refugee*|immigrant*|women’s rights|womens rights|feminis*|coming out|trans rights|drag|drag show',
  emo: 'goth girl|goth|mallgoth|mall goth|hot topic|hates me|hate everything|leave me alone|i’m done|im done|nobody gets me|skull emoji|black nail polish|band tee|moody teen|teenager|self destructive|self-destruct*|sarcas*|cynical|nihilis*|not like other girls|numb inside',
  classical: 'baroque|romantic era|sonata|concerto|ballerina|ballerina*|museum walk|mansion|tea party|victorian|renaissance|gala|refined|chess|ink and quill|candlelight|haunted piano',
  jazz: 'lounge|smoky bar|hotel lobby|piano bar|new orleans|1920s|20s|roaring twenties|flapper|bourbon|cigar*|whisky|sophistication|cocktail hour|supper club|sinatra|rat pack|crooner*',
  soul: 'cookout|old school cookout|family reunion|family cookout|electric slide|spades table',
  crush: 'texts me back|texts you back|text back|texted back|she texts|he texts|texts back|finally texted|like him|like her|i like a|he texted|she texted|texting|smiled at me|sat next to|asked me out|ask her out|ask him out|asking someone out|does he like me|does she like me|obsessing over|someone new|new person|cutie|adorable|cute|coffee date|eye contact|online dating|tinder|hinge',
};
const plain = (s) => s.toLowerCase().replace(/[’‘`]/g, "'").replace(/[“”]/g, '"').normalize('NFC');
const flat = (s) => plain(s).replace(/(\p{L})\1{2,}/gu, '$1$1').replace(/[^\p{L}\p{N}\p{Extended_Pictographic}\u200d\ufe0f'&+]+/gu, ' ').replace(/(^| )'+|'+( |$)/g, ' ').replace(/(\p{Extended_Pictographic}\ufe0f?)/gu, ' $1 ').replace(/\s+/g, ' ').trim();
const noQuote = (s) => s.replace(/'/g, '');
// phrase -> moods, longest phrases first when reading. Stems end in *.
const book = new Map(), stems = [], emoji = new Map(); let longest = 1;
const put = (raw, id, w) => {
  if (!raw) return; if (/\p{Extended_Pictographic}|[✊✝☹]/u.test(raw)) return void emoji.set(raw.replace(/\ufe0f/g, ''), [...(emoji.get(raw.replace(/\ufe0f/g, '')) || []), id]);
  if (raw.endsWith('*')) { const s = noQuote(flat(raw.slice(0, -1))); stems.push([s, id]); raw = s; }
  const k = noQuote(flat(raw)); if (!k) return; const l = book.get(k) || new Map(); l.set(id, Math.max(w, l.get(id) || 0)); book.set(k, l); longest = Math.max(longest, k.split(' ').length);
};
for (const m of MOODS) { put(m.name, m.id, 1.3); for (const w of m.words) put(w, m.id, 1); }
for (const [id, l] of Object.entries(MORE)) if (moodOf.has(id)) for (const w of l.split('|')) put(w, id, 1);
stems.sort((a, b) => b[0].length - a[0].length);
// Words that carry no mood by themselves.
const DULL = new Set(noQuote(`a an the i im i'm i've ive me my mine we us our you your youre you're he she it its it's they them his her hers their this that these those is are was were be been being am do does did doing done have has had having will would can could should shall may might must to of in on at for from with by about into onto over under up out off as and or but so if then than when while after before during because since until just really very too much many lot lots some any all every each other another more most less least not no yes yeah ok okay please give gimme get got getting make makes made making want wanna wanting need needs needing find play playing song songs music playlist tune tunes track tracks listen listening hear something someone somebody anyone everyone everything thing things stuff kind type sort like likes feel feels feeling felt mood moods vibe today tonight now right day days time moment gonna going go goes went gone come coming came let lets let's know think thought see look looks looking say said tell put take one two first last new old good best bad people person who what where why how there here again back still even only also maybe kinda super pretty so much ever never always sometimes im ill i'll id i'd dont don't cant can't wont won't aint ain't isnt isn't didnt didn't doesnt doesn't wasnt wasn't etc u ur r n & + lol lmao tbh rn fr ngl bro bruh dude man guys girl guy boy literally actually basically way bit little big own same next few around down through god lord`).split(/\s+/));
const NOT = new Set('not dont stop never no without isnt aint wont nothing less anti arent wasnt didnt'.split(' '));
const INSTEAD = { sad: 'happy', heartbreak: 'moving', anxious: 'calm', lonely: 'comfort', rage: 'calm', grief: 'comfort', happy: 'sad', hype: 'chill', calm: 'hype', chill: 'hype', love: 'moving', missing: 'moving', bored: 'hype', sleep: 'morning', bittersweet: 'happy', emo: 'happy', villain: 'happy', party: 'chill' };
// "No cap" says no to nothing, and "not in the mood for anything sad" says no from further away.
const SAYING = /\b(no cap|not gonna lie|no lie|no joke|no kidding|no doubt|why not|cant wait|cannot wait|never been (?:this|so|more)|never felt (?:this|so|more))\b/g;
const NEVER = /\b(not in the mood for|(?:dont|do not|didnt) (?:want|wanna|feel like)(?: to)? (?:be|being|feel|feeling|hear|hearing|listen to|listening to)|(?:tired|sick) of (?:being|feeling|all the|hearing)|no more|stop being|stop feeling)(?: (?:anything|any|something|so|too|all|the|this|these|songs|music|that|is|are|about|being|feeling))*(?= )/g;
// What they ask for counts for more than how they are: "I'm sad, make me feel happy".
const WISH = /\b(make me|want to|wanna|need to|trying to|try to|help me|so i can|get me|put me in|give me|looking for|turn my|music to|songs? (?:to|for|that)|something (?:to|for|that))\b[^,.;!?]*$/;
// One slip of the finger: a letter more, less, wrong or swapped.
function slip(a, b) {
  if (a === b) return true; const d = a.length - b.length; if (Math.abs(d) > 1) return false; let i = 0; while (i < a.length && a[i] === b[i]) i++;
  if (d === 0) return a.slice(i + 1) === b.slice(i + 1) || (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2));
  return d > 0 ? a.slice(i + 1) === b.slice(i) : a.slice(i) === b.slice(i + 1);
}
const single = [...book.keys()].filter((k) => !k.includes(' ') && /^[a-z]{5,}$/.test(k));
const turned = (w, k) => k.length === w.length && k[0] === w[0] && [...k].sort().join() === [...w].sort().join();
const short = [...book.keys()].filter((k) => /^[a-z]{4}$/.test(k));
const thin = (w) => w.replace(/(.)\1+/g, '$1');
const fixed = (w) => (!DULL.has(w) && w.length > 3 && single.find((k) => k !== w && thin(k) === thin(w))) || (w.length === 4 && !EVERYDAY.has(w) && !DULL.has(w) ? short.find((k) => turned(w, k)) || null : w.length < 5 || EVERYDAY.has(w) || DULL.has(w) ? null : single.find((k) => k[0] === w[0] && slip(w, k)) || single.find((k) => w.length > 5 && slip(w, k)) || null);
const look = (w) => book.get(w) || (/(.)\1/.test(w) && !EVERYDAY.has(w) && book.get(w.replace(/(.)\1+/g, '$1'))) || (w.endsWith('s') && w.length > 4 && book.get(w.slice(0, -1))) || null;

// { moods: [[id, weight]], styles: [[id, weight]], left: the words that said nothing, care: someone may be in danger }
export function read(text) {
  const clean = flat(text.slice(0, 400)), words = noQuote(clean).replace(SAYING, ' ').replace(NEVER, ' without ').split(' ').filter(Boolean), sum = new Map(), left = [], heard = [], mended = []; let flip = false;
  const add = (id, w) => sum.set(id, (sum.get(id) || 0) + w);
  for (const ch of text.replace(/\ufe0f/g, '').matchAll(/\p{Extended_Pictographic}(?:\u200d\p{Extended_Pictographic})*|🇲🇽/gu)) for (const id of emoji.get(ch[0]) || []) add(id, 1.2);
  for (let i = 0; i < words.length;) {
    let hit = null, n = Math.min(longest, words.length - i);
    for (; n > 0; n--) { const k = words.slice(i, i + n).join(' '); hit = n > 1 ? book.get(k) : look(k); if (hit) break; }
    if (!hit && !DULL.has(words[i])) { n = 1; const s = stems.find(([x]) => x.length > 2 && words[i].startsWith(x) && words[i].length - x.length < 6); if (s) hit = new Map(stems.filter(([x]) => x === s[0]).map(([, id]) => [id, 1])); else { const f = fixed(words[i]); if (f) { hit = book.get(f); mended.push(f); } } }
    if (!hit) { if (!DULL.has(words[i]) && !/^\p{Extended_Pictographic}/u.test(words[i])) left.push(words[i]); i++; continue; }
    const before = words.slice(0, i).join(' '), near = words.slice(Math.max(0, i - 3), i), no = near.filter((w) => NOT.has(w)).length % 2 === 1 && !/\bnot (just|only)\b/.test(before), wish = WISH.test(clean.slice(0, Math.max(0, clean.indexOf(words[i])))) ? 1.5 : 1, dull = n === 1 && DULL.has(words[i]) ? 0.4 : 1;
    const w = (1 + 0.55 * (n - 1)) * wish * dull / Math.sqrt(hit.size);
    for (const [id, v] of hit) { if (no) { flip = true; if (INSTEAD[id]) add(INSTEAD[id], w * 1.2); } else add(id, w * v); }
    heard.push(words.slice(i, i + n).join(' ')); i += n;
  }
  // Driving while it is dark, wet or sad is another mood than a road trip.
  if (sum.has('roadtrip') && !heard.some((h) => /trip|travel|vacation|plane/.test(h)) && ['latenight', 'rain', 'lonely', 'sad', 'heartbreak', 'missing'].some((x) => sum.has(x))) { add('nightdrive', sum.get('roadtrip')); sum.delete('roadtrip'); }
  // Someone who is nervous gets songs for it, and something to settle down with.
  if (sum.has('anxious')) add('calm', sum.get('anxious') * 0.7);
  const care = CARE.test(noQuote(clean)); if (care) { sum.clear(); add('comfort', 2); add('calm', 1); left.length = heard.length = 0; }
  const all = [...sum].sort((a, b) => b[1] - a[1]), top = all[0]?.[1] || 0, keep = all.filter(([, w]) => w > top * 0.42 || (w >= 0.95 && all.length <= 3));
  // "Dark" alone could be many things. In a longer text only the clearest few count.
  return { moods: keep.filter(([id]) => !STYLE.has(id)).slice(0, 4), styles: keep.filter(([id]) => STYLE.has(id)).slice(0, 2), left, heard, fixed: mended, words: words.length, care, flip };
}
const CARE = /\b(kill(ing)? my ?self|kms|suicid(e|al)|end (it all|my life)|want to die|wanna die|dont want to (live|be alive|be here anymore|exist)|self ?harm|hurt(ing)? my ?self|cut(ting)? my ?self|better off dead|no reason to live|take my (own )?life)\b/;

let data = null;
export const load = () => (data ||= fetch(new URL('../data/moods.json', import.meta.url)).then((r) => (r.ok ? r.json() : Promise.reject(new Error('The moods did not load. Check your internet and try again.')))).then((d) => {
  const CDN = 'https://cdn-images.dzcdn.net/images/cover'; const songs = d.songs.map(([title, artist, duration, pic, yt, clean]) => ({ title, artist: d.artists[artist], duration, art: pic ? `${CDN}/${pic}/500x500-000000-80-0-0.jpg` : undefined, yt, clean: !!clean }));
  return { songs, moods: new Map(Object.entries(d.moods)) };
}).catch((e) => { data = null; throw e; }));

const LOW = ['sad', 'heartbreak', 'missing', 'lonely', 'grief', 'rain', 'bittersweet', 'anxious'], UP = ['happy', 'party', 'hype', 'summer', 'dance'], SOFT = ['calm', 'sleep', 'study', 'cozy', 'comfort'], LOUD = ['hype', 'gym', 'rage', 'party', 'metal', 'phonk'];
const AGAINST = [[LOW, UP], [UP, LOW.slice(0, 5)], [SOFT, LOUD], [['gym', 'rage', 'villain', 'aura'], SOFT]];
const spread = (l, max, each) => { const per = new Map(), out = [], rest = []; for (const x of l) { const k = x.artist.toLowerCase(), n = per.get(k) || 0; if (n < each) { per.set(k, n + 1); out.push(x); } else rest.push(x); } return (out.length >= 30 ? out : out.concat(rest)).slice(0, max); };
const same = (a, t) => `${a.split(/,|&| feat| x /i)[0]}|${t.replace(/\s*[([-].*$/, '')}`.toLowerCase().normalize('NFKD').replace(/[^\p{L}\p{N}|]+/gu, '');
// Songs for what was heard. found: songs from people's playlists with this very phrase, [{title, artist, ..., votes}]. lean: moods to lean towards.
export async function songsFor(heard, { found = [], lean = [], skip = new Set(), avoid = [], max = 100, clean = false, stir = 0.12 } = {}) {
  const d = await load(), pool = new Map(), child = clean || [...heard.moods, ...heard.styles].some(([id]) => moodOf.get(id)?.clean);
  const pour = (list, w, kind) => list?.forEach((i, n) => { const s = d.songs[i], k = same(s.artist, s.title), e = pool.get(k) || { s, mood: 0, style: 0, hits: 0, live: 0 }; e[kind] += w * (1 - (0.75 * n) / list.length); e.hits++; pool.set(k, e); });
  const no = new Set(avoid.flatMap((id) => d.moods.get(id) || []).map((i) => d.songs[i]));
  const total = (l) => l.reduce((n, [, w]) => n + w, 0) || 1, mw = total(heard.moods), sw = total(heard.styles);
  for (const [id, w] of heard.moods) pour(d.moods.get(id), w / mw, 'mood'); for (const [id, w] of heard.styles) pour(d.moods.get(id), w / sw, 'style'); for (const id of lean) pour(d.moods.get(id), 0.8, 'mood');
  const most = Math.max(1, ...found.map((t) => t.votes));
  for (const t of found) { const k = same(t.artist, t.title), e = pool.get(k) || { s: t, mood: 0, style: 0, hits: 0, live: 0 }; e.live = t.votes / most; e.said = t.asks; e.hits++; pool.set(k, e); }
  // A kind of music and a mood together: songs that are both come first, then songs people gathered under those very words.
  const both = heard.moods.length && heard.styles.length, trust = heard.moods.length || heard.styles.length ? (heard.words > 2 ? 1.15 : 0.7) : 2;
  // Songs from lists called "sad country" beat songs that are only country. Cheerful songs step back for a sad mood, and the other way round.
  const ask = (l) => l.map(([id]) => moodOf.get(id).ask[0]), pairs = both ? ask(heard.moods).slice(0, 2).map((m) => `${m} ${ask(heard.styles)[0]}`) : [], against = new Set(AGAINST.filter(([a]) => a.some((id) => heard.moods[0]?.[0] === id)).flatMap(([, b]) => b.flatMap((id) => (d.moods.get(id) || []).slice(0, 110).map((i) => d.songs[i]))));
  const score = (e) => (against.has(e.s) ? -0.5 : 0) + (e.said?.some((a) => pairs.includes(a)) ? 0.9 : 0) + (both ? e.mood * 0.45 + e.style * 0.6 + (e.mood && e.style ? 1.4 : 0) : e.mood + e.style) + e.live * trust + (e.hits - 1) * 0.26 + (e.s.yt ? 0.2 : 0) + Math.random() * stir;
  let l = [...pool.values()].filter((e) => !no.has(e.s) && !skip.has(same(e.s.artist, e.s.title)) && !(child && e.s.clean === false)).map((e) => ({ e, n: score(e) }));
  // "Country" said outright means country only. "Tokyo" only leans towards anime.
  if (heard.styles.some(([id]) => heard.heard.some((h) => h === moodOf.get(id).name.toLowerCase() || moodOf.get(id).ask.includes(h)))) { const words = heard.styles.flatMap(([id]) => [moodOf.get(id).name.toLowerCase(), moodOf.get(id).ask[0]]), sure = l.filter((x) => x.e.style || x.e.said?.some((a) => words.some((w) => a.includes(w)))); if (sure.length >= 40) l = sure; }
  return spread(l.sort((a, b) => b.n - a.n).map((x) => x.e.s), max, 3);
}
export const gist = (text) => noQuote(flat(text)).split(' ').filter((w) => !DULL.has(w) && w.length > 1);
// The questions worth asking people's playlists, the most exact first.
export function questions(text, heard) {
  if (heard.care) return ['comfort songs', 'you are not alone'];
  // "Nothing sad" must not ask for sad playlists.
  if (heard.flip && heard.moods.length) return [...heard.moods, ...heard.styles].slice(0, 3).map(([id]) => moodOf.get(id).ask[0]);
  const t = flat(text).slice(0, 70), words = noQuote(t).split(' ').filter((w) => !DULL.has(w) && !/^\p{Extended_Pictographic}/u.test(w)), names = (l) => l.map(([id]) => moodOf.get(id).ask[0]), out = [];
  if (heard.styles.length) for (const m of names(heard.moods).slice(0, 2)) out.push(`${m} ${names(heard.styles)[0]}`);
  if (t.split(' ').length <= 7) out.push(t); if (words.length > 1 && words.length <= 5) out.push(words.join(' '));
  for (const p of heard.heard.filter((x) => x.includes(' ')).sort((a, b) => b.length - a.length).slice(0, 2)) out.push(p);
  if (heard.moods.length > 1) out.push(names(heard.moods).slice(0, 2).join(' ')); if (words.length && t.split(' ').length <= 3 && !/\bedits?\b/.test(t)) out.push(`${t} edit`);
  if (words.length > 5) out.push(words.slice(0, 3).join(' '));
  return [...new Set(out.filter((x) => x.length > 2))].slice(0, 5);
}
// The moods artists on Audius give their own songs, for when No ads is on.
const QUIET = { hype: 'Energizing Excited Fiery', gym: 'Energizing Aggressive', rage: 'Aggressive Fiery', phonk: 'Aggressive', edits: 'Energizing Cool', villain: 'Brooding Gritty', aura: 'Cool Gritty', main: 'Stirring Cool', confident: 'Empowering Cool', motivated: 'Empowering Stirring', happy: 'Upbeat Excited', sad: 'Melancholy', heartbreak: 'Melancholy Yearning', missing: 'Yearning Sentimental', moving: 'Empowering Sentimental', lonely: 'Melancholy Brooding', love: 'Romantic Tender', crush: 'Romantic Upbeat', sexy: 'Sensual', chill: 'Easygoing Cool', calm: 'Peaceful', anxious: 'Peaceful Tender', comfort: 'Tender Peaceful', grief: 'Sentimental Tender', sleep: 'Peaceful', study: 'Peaceful Easygoing', lofi: 'Peaceful Easygoing', party: 'Rowdy Excited', dance: 'Energizing Upbeat', summer: 'Upbeat Easygoing', beach: 'Easygoing', roadtrip: 'Upbeat Stirring', nightdrive: 'Cool Brooding', latenight: 'Brooding Sensual', rain: 'Melancholy Peaceful', cozy: 'Tender Peaceful', bittersweet: 'Sentimental Yearning', dreamy: 'Peaceful Yearning', epic: 'Stirring Serious', jazz: 'Sophisticated', classical: 'Sophisticated Peaceful', rich: 'Cool Sophisticated', metal: 'Aggressive', ragerap: 'Rowdy Aggressive', drill: 'Gritty', edm: 'Energizing', emo: 'Brooding Yearning', protest: 'Defiant', worship: 'Empowering', kids: 'Upbeat', halloween: 'Brooding', wedding: 'Romantic' };
export const quietFor = (heard) => [...new Set([...heard.moods, ...heard.styles].flatMap(([id]) => (QUIET[id] || 'Cool Upbeat').split(' ')))].slice(0, 3);
export { same, DULL };
