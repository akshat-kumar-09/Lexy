import { itemId } from "@/lib/speech/hash";
import type { OpenItem, OpenerItem, PreItem, PrincipleId, WorldId } from "@/lib/presuasion/types";

/**
 * The situations of Pre-suasion, world by world, all written for Lexy. In every opener the best
 * way in comes first, with its note; the games shuffle them. Ids come from the situation, so
 * editing an option never mixes up anyone's progress.
 */

type Way = [line: string, note: string];

const opener = (world: WorldId, situation: string, principle: PrincipleId, ways: Way[]): OpenerItem => ({
  kind: "opener",
  id: itemId(`pre-${world}`, "opener", situation),
  world,
  situation,
  options: ways.map((w) => w[0]),
  notes: ways.map((w) => w[1]),
  principle,
});

const open = (world: WorldId, situation: string, aim: string, principle: PrincipleId, models: string[]): OpenItem => ({
  kind: "open",
  id: itemId(`pre-${world}`, "open", situation),
  world,
  situation,
  aim,
  models,
  principle,
});

export const PRE_BANK: PreItem[] = [
  /* ---------- Work and ventures ---------- */
  opener(
    "venture",
    "Your cofounder has spent months on the product. You've come to think the launch should move back six weeks, and you know they'll take it personally.",
    "we",
    [
      [
        "Before we fix the date, can we spend an hour on what a launch we'd both be proud of looks like?",
        "It points you both at the goal you share, so moving the date becomes a way to reach it rather than a verdict on their work.",
      ],
      [
        "I think we need to push the launch. Don't take it personally.",
        "Telling someone not to take it personally tells them it's personal. The bad news arrives before any reason to hear it.",
      ],
      [
        "Honestly, the product isn't ready, and I think we both know it.",
        "“We both know it” speaks for them. They'll spend the conversation defending the work instead of weighing the date.",
      ],
      [
        "Investors would be furious if we launched something half-baked.",
        "Borrowing someone else's anger is pressure, not a reason. And “half-baked” lands on months of their work.",
      ],
    ]
  ),
  opener(
    "venture",
    "An investor turned you down twice. Since then you've tripled your revenue. You have ten minutes with them over drinks at a conference.",
    "weakspot",
    [
      [
        "You were right to pass last time: the numbers weren't there. Can I show you what's changed?",
        "Granting their old call shows you can take a no, and turns their doubt into the very reason to look again.",
      ],
      [
        "I think you made a mistake passing on us.",
        "Nobody reconsiders a decision while being told it was wrong. You've made them defend the no.",
      ],
      [
        "We're closing the round this week, so this is your last chance.",
        "A deadline in the first breath feels like a shove, and if it isn't strictly true it costs you the relationship.",
      ],
      [
        "Sorry to bother you again, I know you're incredibly busy and you've heard from me twice already, so I'll be quick, I promise.",
        "Apologising for being there casts you as an interruption. You've tripled revenue; begin from there.",
      ],
    ]
  ),
  opener(
    "venture",
    "You want to ask for a raise. The company has had a hard quarter, and your manager is stretched thin.",
    "moment",
    [
      [
        "When would suit you for half an hour this week? I'd like your advice on where my role is heading.",
        "A booked time lets them come to it ready rather than ambushed, and asking their advice puts them beside you, not across a desk.",
      ],
      [
        "Got a minute? It's about my salary.",
        "A busy manager in a hard quarter hears “salary” as one more problem. Snatched timing decides the answer before you've made your case.",
      ],
      [
        "I've had an offer from elsewhere, so we should talk.",
        "Unless you'd truly go, it's a bluff; even if you would, it turns the talk into a negotiation under threat.",
      ],
      [
        "I know things are tight, and it's probably a terrible time to bring this up, and you can say no, but I was wondering about a raise…",
        "You've argued against yourself before you've begun. Now all they have to do is agree with you.",
      ],
    ]
  ),
  opener(
    "venture",
    "A client has emailed, furious: you missed a deadline, and you did miss it. You're about to ring them.",
    "weakspot",
    [
      [
        "You're right, we missed it, and I'm sorry. Before I explain anything, tell me what it's cost you.",
        "Owning it plainly takes the fight out of the call, and asking about their side first shows you're there to fix it, not to defend yourself.",
      ],
      [
        "To be fair, the brief did change twice.",
        "Even if it's true, it's a defence in the first breath. They'll hear excuses and stop listening.",
      ],
      [
        "I completely understand your frustration.",
        "A stock phrase, and they know it. It sounds like a script, not like someone who's sorry.",
      ],
      [
        "Let's not get emotional about this.",
        "Telling an angry person to calm down rarely calms them. It makes their anger the problem instead of the miss.",
      ],
    ]
  ),
  opener(
    "venture",
    "There's a founder you admire whose company is a few years ahead of yours. You'd love them to mentor you, but you've only met once.",
    "advice",
    [
      [
        "I'm about to hire my first salesperson, and you've done it. Could I buy you a coffee and ask your advice?",
        "A specific question is easy to say yes to, and asking for advice brings them alongside you. Mentors are made one good conversation at a time.",
      ],
      [
        "Would you be my mentor?",
        "A large, open-ended role asked of someone who barely knows you. It's far easier to decline a role than a coffee.",
      ],
      [
        "Everyone says you're a genius at this, and honestly, I've followed everything you've done for years. I'd love to pick your brain sometime.",
        "Flattery as a run-up reads as a set-up, and “pick your brain” sounds like taking, not asking.",
      ],
    ]
  ),
  opener(
    "venture",
    "Someone on your team, usually excellent, has handed in two careless pieces of work in a row. You want to raise it.",
    "ask",
    [
      [
        "Your work is usually the best on the team, which is why these last two surprised me. Is something going on?",
        "It starts from the standard they've set, then asks instead of accusing. They can tell you what's happening before you guess.",
      ],
      [
        "Your last two pieces weren't good enough.",
        "True, perhaps, but it leaves them nowhere to go but defensive, and it ignores the record that makes this unusual.",
      ],
      [
        "Great job lately! Just one tiny thing…",
        "Praise you don't mean, then a “tiny thing” they'll soon learn isn't tiny. It teaches them to distrust your praise.",
      ],
      [
        "A few people have noticed your work slipping.",
        "Unnamed people make it feel like gossip and a verdict. Speak for yourself.",
      ],
    ]
  ),
  opener(
    "venture",
    "You run a small bakery. Your flour supplier of ten years has just raised prices by a fifth. You want to negotiate, not walk away.",
    "we",
    [
      [
        "We've worked together ten years, and I'd like ten more. Can we find a price that keeps us both in business?",
        "The shared history comes first, so the price becomes a problem you solve together, not a contest over who blinks.",
      ],
      [
        "A fifth? That's outrageous.",
        "It puts them on the defensive at once. Now they must justify the rise instead of looking for room.",
      ],
      [
        "I've had quotes from three other suppliers this week, and frankly they're all well below yours, so you'll need to do better.",
        "Opening with a threat to leave tells them the ten years count for little. Keep your alternatives for later, if you need them.",
      ],
    ]
  ),
  open(
    "venture",
    "Business is down. You have to tell your team of six there will be no bonuses this year, and you want them to stay.",
    "Open the meeting so they hear it as a team facing something together, not as a cut handed down.",
    "we",
    [
      "Before I share the numbers: we're in this together, and I'll tell you everything I know.",
      "I've got hard news, and I want to give it to you straight, then work out the next six months with you.",
    ]
  ),
  open(
    "venture",
    "Last year your boss turned down an idea a lot like the one you're about to pitch. This one is different, but they may not see why at first.",
    "Begin so they listen to the new idea instead of remembering the old no.",
    "weakspot",
    [
      "You turned down something like this last year, and you were right to. Here's what I learned from it.",
      "I took what you said about last year's idea to heart. Can I show you what it turned into?",
    ]
  ),

  /* ---------- Friendship ---------- */
  opener(
    "friendship",
    "A close friend has cancelled on you four times in two months, always at the last minute. You want to say something without losing them.",
    "spotlight",
    [
      [
        "I miss you, and I've noticed we keep not managing to meet. Is everything all right?",
        "It leads with the friendship, not the grievance, and leaves room for a reason you don't know about yet.",
      ],
      [
        "You always cancel on me.",
        "“Always” turns a pattern into a charge. They'll argue about the word instead of the problem.",
      ],
      [
        "I guess I'm just not a priority for you any more, which is fine, I just wish you'd tell me instead of cancelling every time.",
        "Guilt dressed as resignation. It asks them to rescue your feelings rather than tell you what's going on.",
      ],
      [
        "It's fine, honestly, I'm used to it.",
        "Saying “fine” when it isn't leaves them to decode you, and it closes the very door you want opened.",
      ],
    ]
  ),
  opener(
    "friendship",
    "Six months ago you lent a friend £300. They haven't mentioned it since, and you need it back.",
    "ask",
    [
      [
        "Can I bring up something slightly awkward? It's the £300. Could we work out a way to settle it?",
        "Naming the awkwardness takes the sting out, and asking how to settle it lets them keep their dignity while they say yes.",
      ],
      [
        "Hey, big spender, still got my three hundred quid?",
        "A joke lets you raise it without raising it, and lets them laugh it off too. In company, it also shames them.",
      ],
      [
        "I can't believe it's been six months and you haven't even mentioned the money.",
        "It opens with a charge against their character. They'll defend themselves before they think about paying.",
      ],
    ]
  ),
  opener(
    "friendship",
    "A friend is about to put their savings into opening a café. They've asked what you think, and you have real doubts.",
    "we",
    [
      [
        "I want this to work for you, so can I tell you the parts that worry me, and you tell me what I'm missing?",
        "It puts you on their side before the doubts arrive, and invites them to answer the worries rather than merely hear them.",
      ],
      [
        "Have you looked at the numbers? Most cafés close within a couple of years, and the rent round there is huge. I just think you should know.",
        "Leading with the figures before any warmth is a door slammed. It tells them your mind is made up.",
      ],
      [
        "It sounds amazing! You'll be brilliant.",
        "Kind for a minute, costly later. They asked because they wanted the truth from someone who cares.",
      ],
      [
        "I'll be honest, I wouldn't do it.",
        "Honest, but it makes it about you, and gives a verdict before any understanding. Ask what they've weighed first.",
      ],
    ]
  ),
  opener(
    "friendship",
    "In a group, a friend keeps joking about your accent. They mean it affectionately, but it has started to sting.",
    "moment",
    [
      [
        "Can I grab you on your own for a minute? There's something small I'd like to mention.",
        "Raising it in private spares you both an audience, and keeping it “small” tells them it's fixable, not a falling-out.",
      ],
      [
        "Can you not do that? It's actually really annoying.",
        "In front of the group they'll feel shown up, and defend the joke instead of hearing you.",
      ],
      [
        "Ha, good one.",
        "It keeps the peace tonight and teaches them the joke works. The sting will only grow.",
      ],
      [
        "I didn't want to say anything in front of everyone, but you were really out of order tonight, and I think you know it.",
        "Too big a charge for something they meant kindly, and sent as a message it will be read in the worst possible tone.",
      ],
    ]
  ),
  opener(
    "friendship",
    "Two of your friends have fallen out, and each keeps asking whose side you're on. You're about to see one of them.",
    "spotlight",
    [
      [
        "I care about you both, and I'm not going to pick a side. Can I tell you how this looks from the middle?",
        "Saying where you stand first ends the recruiting, and asking leave to share your view keeps it an offer, not a ruling.",
      ],
      [
        "Honestly, I think you're both being childish.",
        "Now they've fallen out with you as well. A verdict on both of them makes neither listen.",
      ],
      [
        "Between us, they've been saying awful things about you.",
        "Carrying tales feeds the fire, and makes you the friend who passes things on.",
      ],
    ]
  ),
  opener(
    "friendship",
    "During a rough patch, you went quiet on a good friend for most of a year. You want to get back in touch.",
    "weakspot",
    [
      [
        "I owe you an apology for disappearing. I'd love to tell you why over a drink, if you're up for it.",
        "Owning the silence first means they don't have to raise it, and the invitation gives them an easy yes.",
      ],
      [
        "Hey, stranger! Long time no speak!",
        "Breezy, as if nothing happened. The silence stays unspoken, and they're left to decide whether to mention it.",
      ],
      [
        "I know you're probably angry with me, and you have every right to be. I've been a terrible friend, and I'd understand if you never wanted to speak to me again.",
        "It tells them how to feel and makes your guilt the subject. Say sorry once, then move to the invitation.",
      ],
      [
        "You could have reached out too, you know.",
        "Perhaps true, but it splits the blame before you've taken any. It sounds defensive.",
      ],
    ]
  ),
  opener(
    "friendship",
    "A friend works at a company you'd love to join. You'd like an introduction to the hiring manager, but you don't want them to feel used.",
    "advice",
    [
      [
        "Could I ask your advice? You know the place, and I'm wondering whether I'd be a good fit there.",
        "Asking their advice leaves them free to judge whether to vouch for you. An introduction offered is worth far more than one extracted.",
      ],
      [
        "Can you get me a job at your company?",
        "It skips their judgement and makes their reputation the price of your favour. Too much, too soon.",
      ],
      [
        "It's been ages, we must catch up! Also, is your company hiring?",
        "The catch-up sounds like a run-up to the ask. They'll notice, and wonder about your next invitation.",
      ],
    ]
  ),
  open(
    "friendship",
    "Your best friend is about to get engaged to someone you don't trust. You've decided to say something, once.",
    "Begin so your friend knows you're on their side before they hear a single doubt.",
    "ask",
    [
      "I love you, and I'll be there whatever you decide. Can I tell you something that's been on my mind, just once?",
      "You matter more to me than being right does. Will you let me say one honest thing? Then I'll drop it.",
    ]
  ),
  open(
    "friendship",
    "A friend complains about their job every time you meet. You've started to dread the evenings, and you want to change how they go.",
    "Open it as a change you'd both enjoy, not as a complaint about them.",
    "we",
    [
      "Can I suggest something for tonight? Let's give work ten minutes, then talk about anything else.",
      "I've noticed we always end up on your job, and I think it keeps you stuck in it. Fancy a night off from it?",
    ]
  ),

  /* ---------- Love and family ---------- */
  opener(
    "love",
    "You feel you do most of the housework, and you've started to resent it. Your partner doesn't seem to notice.",
    "moment",
    [
      [
        "Could we sit down this weekend and work out a split of the housework that feels fair to us both?",
        "A set time, away from a sink full of dishes, and “fair to us both” makes it a joint project rather than a list of charges.",
      ],
      [
        "I suppose I'll do this as well, then.",
        "Sarcasm at the sink says plenty and asks for nothing. It starts a row about your tone, not about the chores.",
      ],
      [
        "You never do anything around here.",
        "“Never” is easy to disprove, and starts an argument about the exceptions.",
      ],
      [
        "I was talking to Sam and Jo, and they split everything fifty-fifty. I just think it would be nice if you pitched in like that.",
        "A comparison stings and changes the subject to other couples. Talk about the two of you.",
      ],
    ]
  ),
  opener(
    "love",
    "You've been together a year. You'd like to know whether your partner sees a future together, and you're nervous of the answer.",
    "spotlight",
    [
      [
        "I've been so happy this year. Could we talk about where we each see this going?",
        "It opens with the happiness, so the question comes from security rather than threat, and “each” leaves room for their honest answer.",
      ],
      [
        "We need to talk.",
        "Three words that make any heart sink. They'll brace for bad news and arrive defensive.",
      ],
      [
        "I need to know if you're actually serious about me, because I'm not going to waste another year waiting for you to decide.",
        "An ultimatum before a conversation. It forces a yes or no when what you wanted was to understand them.",
      ],
      [
        "My mum keeps asking when we're getting married.",
        "Hiding behind someone else's question. It isn't what you want to ask, so you won't get the answer you want.",
      ],
    ]
  ),
  opener(
    "love",
    "You're leaving a steady job to start your own business. Your parents worry about money and will be upset.",
    "advice",
    [
      [
        "I've made a big decision, and I wanted you to hear it from me. Will you help me think through the risks?",
        "Asking for their help gives their worry somewhere useful to go, and it shows you've thought it through.",
      ],
      [
        "Don't freak out, but I've quit my job.",
        "“Don't freak out” tells them to brace, and the news arrives with none of your reasons behind it.",
      ],
      [
        "You always told me to follow my dreams, right? Well, I'm finally doing it: I've handed in my notice to start my own business!",
        "Using their own words as a trap, then the news before any reasons. It wins agreement in theory and resentment in practice.",
      ],
    ]
  ),
  opener(
    "love",
    "Your partner has been drinking more, most evenings now. You're worried, and they get defensive whenever it comes up.",
    "moment",
    [
      [
        "Could we talk tomorrow over breakfast? I've been worried about you, and I'd like to understand how you're doing.",
        "Sober, rested, unhurried: the morning gives the talk its best chance, and “worried about you” leads with care, not judgement.",
      ],
      [
        "Another one? Really?",
        "With a glass in their hand, it's a jab. It shames rather than opens.",
      ],
      [
        "You're turning into your father.",
        "It wounds where they're most tender. Nothing after it will be heard.",
      ],
      [
        "I read an article about functional alcoholics…",
        "Arriving with research makes it a case against them. Begin with how you feel, not with a label.",
      ],
    ]
  ),
  opener(
    "love",
    "Your partner's family expects you both every Christmas. This year you'd love to spend it with yours.",
    "ask",
    [
      [
        "What did you love about Christmas growing up? I'd like us to decide together how we do ours.",
        "Starting with what they cherish draws out their real reasons, and “decide together” makes it a shared choice, not a tug of war.",
      ],
      [
        "We've been to yours every year since we met, so it's only fair we go to my parents' this year. I've already told them we're coming.",
        "A decision announced as a verdict, and already settled without them. Argue fairness first and they'll argue fairness back.",
      ],
      [
        "Your family's Christmases are honestly exhausting.",
        "It turns a question about plans into an attack on their family. They'll defend them instead of planning with you.",
      ],
    ]
  ),
  opener(
    "love",
    "You've been seeing someone for two months. They're lovely, but you know it isn't right, and you want to end it kindly.",
    "spotlight",
    [
      [
        "I've really liked getting to know you, which is why I want to be straight with you: I don't think we're right for each other.",
        "Warm and clear in the same breath. A kind ending doesn't keep them guessing; it leads with what was true and good.",
      ],
      [
        "It's not you, it's me.",
        "A line everyone has heard, so it sounds like an exit, not an explanation. Brief and specific is kinder.",
      ],
      [
        "I've just been really busy lately…",
        "A vague excuse leaves them hoping and wondering. Fading out feels gentler and hurts for longer.",
      ],
      [
        "Maybe we should see other people? I don't know.",
        "So unsure that they can't tell whether it's over. Here, clarity is the kindness.",
      ],
    ]
  ),
  opener(
    "love",
    "Your younger brother has asked to borrow money again. He never paid back the last loan. You want to say no without a rift.",
    "we",
    [
      [
        "I love you, and I want to help in a way that doesn't come between us. Can we talk about what's going on first?",
        "It names what you both want to protect, then asks about the need behind the request, which may have a better answer than money.",
      ],
      [
        "You still owe me from last time.",
        "True, and a ledger. It answers his request with a debt and drags the talk into the past.",
      ],
      [
        "Fine, but this is the last time.",
        "A yes you'll resent, and a “last time” neither of you believes.",
      ],
      [
        "I spoke to Mum about it, and we both think you need to stand on your own two feet, so I'm not lending you any more.",
        "Bringing someone else in drags them into it, and makes it look as if you're ganging up on him.",
      ],
    ]
  ),
  open(
    "love",
    "You'd like you and your partner to see a couples counsellor. You're afraid they'll hear it as “we're failing”.",
    "Open so counselling sounds like looking after something good, not repairing something broken.",
    "spotlight",
    [
      "I want us to be this good in twenty years. Would you think about seeing someone with me, the way people see a coach?",
      "We're worth looking after. Can I suggest something I think could make us even better together?",
    ]
  ),
  open(
    "love",
    "Your teenager has gone quiet and spends every evening in their room. You want to reach them without a lecture.",
    "Find a way in that invites them to talk without making them feel watched.",
    "moment",
    [
      "I'm driving out to get chips. Want to come?",
      "I could use a hand with something on Saturday. And I miss you; it'd be nice to hang out.",
    ]
  ),

  /* ---------- Society ---------- */
  opener(
    "society",
    "Your new neighbour's dog barks for hours while they're at work. You haven't met them yet.",
    "we",
    [
      [
        "Hi, I'm from number twelve, I've been meaning to say hello. There's something about the dog I think you'd want to know.",
        "Meeting first turns you from a stranger with a grievance into a neighbour, and “you'd want to know” assumes the best: most owners have no idea.",
      ],
      [
        "Your dog barks ALL DAY. Some of us work from home.",
        "A note through the door is a complaint they can't answer. Capitals and sarcasm start a feud on day one.",
      ],
      [
        "Do you know your dog never stops barking?",
        "A question that's really an accusation, and the first thing they ever hear from you.",
      ],
      [
        "I've reported the noise to the council; thought you should know.",
        "Going over their head before speaking skips the easy fix and makes your neighbour an opponent.",
      ],
    ]
  ),
  opener(
    "society",
    "At a family dinner, your uncle makes a sweeping remark about immigrants, and the table goes quiet. You'd like to respond without wrecking the evening.",
    "ask",
    [
      [
        "What's made you see it that way? My experience has been different, and I'm curious.",
        "A real question lowers the temperature and earns you a hearing; he can explain rather than defend.",
      ],
      [
        "That's racist.",
        "Perhaps fair, but it ends the conversation. He'll defend himself and change no one's mind, least of all his own.",
      ],
      [
        "Anyway, who wants more potatoes?",
        "Peace for now, but silence can sound like agreement, especially to anyone at the table it hurt.",
      ],
      [
        "Here we go again. Have you actually met any immigrants, or do you get all this from the papers?",
        "Mockery wins a laugh and loses him. He'll remember the jibe, not your point.",
      ],
    ]
  ),
  opener(
    "society",
    "Your town plans to turn a park into a car park. You're speaking at the public meeting, and many in the room want more parking.",
    "we",
    [
      [
        "We all want a town people can get to and want to stay in. I'd like to talk about how we get both.",
        "Starting from the goal the room shares makes the drivers your allies, not your opponents. Now parking and the park are both on the table.",
      ],
      [
        "Anyone who supports this plan doesn't care about our children.",
        "It insults half the room in the first sentence. They'll stop listening and start waiting to reply.",
      ],
      [
        "I've prepared some statistics on green space and mental health.",
        "Facts matter, but leading with them before any common ground sounds like a lecture to people who feel unheard.",
      ],
    ]
  ),
  opener(
    "society",
    "In the quiet carriage of a train, someone is playing music out loud from their phone. You'd like them to stop.",
    "ask",
    [
      [
        "Excuse me, would you mind using headphones? I'm trying to read.",
        "Short, polite and specific. A request with a reason is easy to grant, and “would you mind” gives them a graceful way to agree.",
      ],
      [
        "Some people really have no idea how to behave in a quiet carriage. It's written on the windows, for goodness' sake.",
        "Said to everyone and no one, it shames without asking. They'll dig in to save face.",
      ],
      [
        "Turn that off. Now.",
        "An order from a stranger invites a “make me”. A request costs you nothing and works far more often.",
      ],
      [
        "Is that really necessary?",
        "A rhetorical question is a complaint in disguise. It invites an argument, not quiet.",
      ],
    ]
  ),
  opener(
    "society",
    "You're collecting for the local food bank. A neighbour you know slightly answers the door.",
    "we",
    [
      [
        "Hi! I'm collecting for the food bank on the high street. It fed forty families round here last winter. Could you help?",
        "“Round here” makes the cause theirs too. It points to people they live among, not to a distant charity.",
      ],
      [
        "I'm sure someone like you can afford to give something.",
        "It presumes on their wallet and flatters with a sting. People give from warmth, not under pressure.",
      ],
      [
        "Everyone else on the street has given.",
        "Social pressure first, the cause second. And if it isn't strictly true, it's also a lie.",
      ],
      [
        "Sorry, I know everyone hates being asked for money…",
        "Apologising for asking tells them giving is a burden. You're offering a chance to help; say so.",
      ],
    ]
  ),
  opener(
    "society",
    "In a meeting, a colleague brushed off a junior colleague's idea with a sexist joke, and a few people laughed awkwardly. You want to raise it with him afterwards.",
    "moment",
    [
      [
        "Have you got five minutes? I want to mention something from the meeting, because I think you'd want to know how it landed.",
        "In private, with time, and assuming he'd want to know: it gives him the chance to put it right instead of defending it.",
      ],
      [
        "That joke was disgusting, and everyone thought so.",
        "Speaking for everyone and opening with disgust leaves him no way back but to dig in.",
      ],
      [
        "I'm sure you didn't mean anything by it, and personally I didn't mind, but some people in there might be a bit more sensitive about that sort of thing.",
        "It excuses him and blames the hurt on “sensitive” people. Say plainly what you saw.",
      ],
    ]
  ),
  opener(
    "society",
    "In your shared house, nobody sorts the recycling, and it's always you who ends up doing it. There's a house group chat.",
    "we",
    [
      [
        "Could we take ten minutes at dinner on Sunday to sort out the bins? I've got an idea that'd make it easy for all of us.",
        "Face to face, at a set time, with a fix that helps everyone: it's a plan, not a telling-off.",
      ],
      [
        "Some of us are sick of doing ALL the recycling 🙂",
        "Passive-aggressive in the group chat: everyone feels accused, nobody feels asked, and the smiley fools no one.",
      ],
      [
        "Whoever keeps putting glass in the paper bin, please stop.",
        "A complaint addressed to “whoever” is ignored by everyone. It names a problem but asks no one.",
      ],
    ]
  ),
  open(
    "society",
    "There have been three near-misses on the road outside the local primary school. You have two minutes with a councillor at their open surgery.",
    "Open so they see a problem they can solve, and would be glad to, rather than one more complaint.",
    "advice",
    [
      "Could I ask your advice? There's a crossing outside the primary school that's had three near-misses, and I don't know who can change it.",
      "I think there's something you could fix this year that every parent at the school would thank you for. Can I show you?",
    ]
  ),
  open(
    "society",
    "A friend has shared a post claiming there's a new tax on cash. It's false, and you want to tell them without embarrassing them.",
    "Begin so they can change their mind without losing face.",
    "weakspot",
    [
      "I nearly shared that one too. Then I looked it up, and it turns out it isn't true. Want to see what I found?",
      "That one fooled me as well, at first. Have you seen that it's been corrected?",
    ]
  ),
];

const BY_ID = new Map(PRE_BANK.map((i) => [i.id, i]));

export function preItem(id: string): PreItem | undefined {
  return BY_ID.get(id);
}

export function preBankFor(world: WorldId): PreItem[] {
  return PRE_BANK.filter((i) => i.world === world);
}
