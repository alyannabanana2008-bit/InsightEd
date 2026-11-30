// Offline, rule-based auto-correction for English. Add school-specific typos to FIXES.

export type TextKind = 'prompt' | 'direction' | 'choice' | 'title';

// "wrong:right" pairs. Only misspellings that cannot be a different real word.
const FIXES = new Map(
  `teh:the adn:and taht:that thsi:this wich:which whcih:which whic:which waht:what hwat:what wehn:when wher:where
  becuase:because becasue:because beacuse:because recieve:receive recieved:received beleive:believe
  seperate:separate definately:definitely occured:occurred occurence:occurrence untill:until
  folowing:following follwing:following followng:following foloing:following
  anwser:answer anser:answer answr:answer answres:answers quesion:question qustion:question questoin:question
  questin:question corect:correct corrrect:correct corret:correct chosen:chosen choise:choice choises:choices chocie:choice
  chose_:chose leter:letter lettter:letter sentance:sentence sentense:sentence statment:statement statemnt:statement
  paragrah:paragraph paragragh:paragraph exmaple:example examle:example direciton:direction directon:direction
  instrcution:instruction instuction:instruction identfy:identify indentify:identify idenify:identify
  discribe:describe decribe:describe explian:explain expalin:explain encirle:encircle encircel:encircle
  underlne:underline wirte:write writting:writing writen:written choosen:chosen
  enviroment:environment enviornment:environment goverment:government govenment:government
  sceince:science scince:science mathmatics:mathematics langauge:language lenght:length heigth:height
  wieght:weight temperture:temperature tempreture:temperature measurment:measurement experiement:experiment
  procces:process proccess:process orgainsm:organism photosynthsis:photosynthesis
  importnat:important improtant:important diffrent:different diferent:different simliar:similar similiar:similar
  neccessary:necessary necesary:necessary accomodate:accommodate begining:beginning calender:calendar
  comittee:committee concious:conscious existance:existence independant:independent knowlege:knowledge
  libary:library mispell:misspell noticable:noticeable posession:possession prefered:preferred
  publically:publicly refered:referred succesful:successful sucessful:successful tommorow:tomorrow
  truely:truly wierd:weird alot:a_lot dont:don't doesnt:doesn't didnt:didn't isnt:isn't arent:aren't
  wasnt:wasn't werent:weren't cant:can't shouldnt:shouldn't couldnt:couldn't wouldnt:wouldn't thier:their
  freind:friend peice:piece studnet:student studnets:students techer:teacher shcool:school`
    .split(/\s+/)
    .map((pair) => pair.split(':') as [string, string])
    .filter(([wrong, right]) => wrong !== right && !wrong.endsWith('_'))
);

const ABBREVIATION = /(?:\b(?:e\.g|i\.e|etc|vs|dr|mr|mrs|ms|sr|jr|no|fig)\.)$/i;

/** Corrects one word, keeping its capital letter. */
export function fixWord(word: string): string {
  if (word === 'i') return 'I';
  if (word.length > 1 && word === word.toUpperCase()) return word; // acronym
  const fix = FIXES.get(word.toLowerCase())?.replace('_', ' ');
  if (!fix) return word;
  return word[0] === word[0].toUpperCase() ? fix[0].toUpperCase() + fix.slice(1) : fix;
}

/** Capitalizes a word unless its spelling is special (pH, mRNA, iPhone, x). */
function capitalizeWord(word: string): string {
  if (word.length < 2 && word !== 'a') return word;
  if (/[A-Z0-9]/.test(word.slice(1)) || !/^[a-z]/.test(word)) return word;
  return word[0].toUpperCase() + word.slice(1);
}

const startsSentence = (before: string) => {
  const head = before.trimEnd();
  return head === '' || (/[.!?]$/.test(head) && /\s$/.test(before) && !ABBREVIATION.test(head));
};

export function capitalizeSentences(text: string): string {
  return text.replace(/[A-Za-z][A-Za-z0-9']*/g, (word, at: number) =>
    startsSentence(text.slice(0, at)) ? capitalizeWord(word) : word
  );
}

/** Corrects the word that ends right before `end`. */
export function fixWordBefore(text: string, end: number) {
  const match = text.slice(0, end).match(/(^|[\s("“])([A-Za-z']+)([.,!?;:)"”]*\s*)$/);
  if (!match) return { text, shift: 0 };
  const [, , word, tail] = match;
  const start = end - tail.length - word.length;
  let next = fixWord(word);
  if (startsSentence(text.slice(0, start))) next = capitalizeWord(next);
  return { text: text.slice(0, start) + next + text.slice(start + word.length), shift: next.length - word.length };
}

const QUESTION = /^(who|whom|whose|what|when|where|why|how|which|is|are|am|was|were|do|does|did|can|could|will|would|should|shall|may|might|has|have|had)\b/i;
const COMMAND = /^(do not|don't|choose|write|identify|encircle|underline|read|answer|select|match|explain|describe|list|give|match|arrange|solve|compute|draw|label|define|compare|discuss|create|make|put|shade|fill|find|name|state|show|use|follow|refer|analyze|evaluate|complete|determine|enumerate|present|prepare)\b/i;
const VERB = /\b(is|are|am|was|were|be|has|have|had|do|does|did|can|could|will|would|should|must|may|might|makes?|produces?|causes?|uses?|helps?|gives?|shows?|occurs?|happens?|contains?|provides?|allows?|becomes?|refers?|means?|needs?|takes?|forms?|carries)\b/i;

/** Adds "?" or "." when the text clearly needs one. */
export function addEndPunctuation(text: string, kind: TextKind): string {
  const body = text.trimEnd();
  if (kind === 'title' || !body || /[.?!:;,_…\-–—=)\]]["”']?$/.test(body)) return body;
  const sentence = body.split(/(?<=[.?!])\s+/).pop()!;
  const words = sentence.split(/\s+/).length;
  // Choices: only full sentences.
  if (kind === 'choice') return words >= 4 && VERB.test(sentence) ? `${body}.` : body;
  if (COMMAND.test(sentence)) return `${body}.`;
  // "When water boils, what happens" asks in the last clause.
  const clause = sentence.split(/,\s*/).pop()!;
  const isQuestion = sentence.includes(',')
    ? QUESTION.test(clause) && !/^(which|who|where|when)\b.*\b(is|are|was|were)\b.*ing$/i.test(clause)
    : QUESTION.test(sentence);
  if (isQuestion && words > 1) return `${body}?`;
  return words >= 3 && (VERB.test(sentence) || words >= 7) ? `${body}.` : body;
}

/** Applied when the teacher leaves a text box. */
export function finishText(text: string, kind: TextKind): string {
  if (!text.trim()) return text;
  const fixed = fixWordBefore(text.trimEnd(), text.trimEnd().length).text;
  return addEndPunctuation(capitalizeSentences(fixed), kind);
}
