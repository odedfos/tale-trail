// Registers the built-in activity types. To add a type: write a component that
// takes ActivityProps, register it here, and add its name to
// KNOWN_ACTIVITY_TYPES in src/content/validate.ts.

import { Pronunciation } from './Pronunciation';
import { registerActivity } from './registry';
import { SentenceBuilder } from './SentenceBuilder';
import { VideoActivity } from './VideoActivity';
import { FillGap } from './vocab/FillGap';
import { ListenPick } from './vocab/ListenPick';
import { MemoryPairs } from './vocab/MemoryPairs';
import { PictureMatch } from './vocab/PictureMatch';
import { SpellIt } from './vocab/SpellIt';

registerActivity({ type: 'video', label: 'Watch', icon: 'film', instruction: 'Watch the video.', component: VideoActivity, hideProgress: true });
registerActivity({ type: 'picture-match', label: 'Picture match', icon: 'image', instruction: 'Look at the picture. Pick the word.', component: PictureMatch });
registerActivity({ type: 'listen-pick', label: 'Listen and pick', icon: 'ear', instruction: 'Listen. Pick the right one.', component: ListenPick });
registerActivity({ type: 'memory-pairs', label: 'Memory pairs', icon: 'cards', instruction: 'Find the word and its picture.', component: MemoryPairs });
registerActivity({ type: 'spell-it', label: 'Spell it', icon: 'letters', instruction: 'Listen. Spell the word.', component: SpellIt });
registerActivity({ type: 'fill-gap', label: 'Fill the gap', icon: 'puzzle', instruction: 'Pick the missing word.', component: FillGap });
registerActivity({ type: 'sentence-builder', label: 'Build sentences', icon: 'blocks', instruction: 'Listen. Put the words in order.', component: SentenceBuilder });
registerActivity({ type: 'pronunciation', label: 'Say it', icon: 'mic', instruction: 'Listen. Then say the sentence.', component: Pronunciation });
