# AI In Legal Tech

Source deck: https://claude.ai/artifact/4nwmd8bouQhiNDHnuE8oFE


## Section: Opening: designing legal tech while AI grew up


### Slide 1: cover

[image 384b246eb36db74603305eaffb63668e] alt: Reading glasses on papers beside a laptop and coffee mug at a desk overlooking a city
p .eyebrow: AI IN LEGAL TECH · CASETEXT → CICERO
h1 .hero: Designing for Legal Tech While "AI" Grew Up.
p .lede: From machine learning that found missing case law to AI powered contract management, one thing stayed consistent: professionals who couldn't afford to be wrong.
p .byline: Bernardo Garcia · Founding Director of Design, Casetext · Contract Designer, Cicero Technologies

### Slide 2: eras

p: AN AI STORY
h2: Same Audience,  Two Acts.
p: 2016
p: Casetext
p: CARA introduced. Machine learning and data science helps attorneys find cases not mentioned in a brief.
p: Nov 2022
p: ChatGPT ships
p: Suddenly every pitch deck says AI on slide one. (Hi.)
p: 2023
p: Thomson Reuters buys Casetext
p: CARA + LLMs became the base of CoCounsel leading to a $650 acquisition.
p: 2025
p: Cicero
p: An AI plugin inside Microsoft Word that reads contracts, mitigates risk by playbook categories and drafts redlines for approval.

Speaker notes:
- During my time in legal tech the meaning of "AI" kept changing. 

- Casetext was AI legal research back when AI meant machine learning and data science. Cicero is AI contract review built on an LLM. 

- The machines got a lot smarter. But designs job remained earning an attorney's trust.

## Section: Era 01, pre-LLM: Casetext, ML and data science


### Slide 3: era1

p .divider-num: Act 1
p .eyebrow-light: ACT 1 · PRE-LLM · CASETEXT · CARA
h2 .statement: Back When AI Was Just Machine Learning And Data Science.
p .lede-light: We called it AI anyway. It sounded better in the pitch deck, and to be fair, the citation graphs were pretty smart.

Speaker notes:
- Inside joke for anyone who worked in tech before 2022: "AI" used to mean a well tuned ML model and a data science team. - No chatbots, no prompts. Just models that discovered cases and found the passages courts cite most. 

- The models were only half of it. The other half was making the experience good enough that attorneys would trust it with their reputations.

### Slide 4: before

p: THEN · THE STATUS QUO
h2: Trusted Tools That Felt Like Relics.
li: Outdated, slow and expensive
li: Answers buried in menus and filters
li: Trusted anyway, so they owned the market
[image a664efba05cee81f7ef6806585d68f3c] alt: Three evenly spaced competitor screens: Westlaw and LexisNexis CaseMap on top, the Lexis jurisdiction filter below
p: ACT 1 · PRE-LLM · CASETEXT · CARA

Speaker notes:
- This was competitor research we did on Westlaw and Lexis - the Duopoly. Look at the density here. 

- Westlaw and LexisNexis were outdated, hard to use and expensive, but they still owned the market because the legal community trusted them. 

- Finding a case meant digging through layers of menus, filters and workarounds.

### Slide 5: challenge

p .eyebrow: THE CHALLENGE
h2 .title: Four Things Stood Between Attorneys And A Better Tool.
p .card-num: 01
h3 .card-title: Discovering.
p .card-body: Research took so long it felt like searching for a needle in a haystack.
p .card-num: 02
h3 .card-title: Understanding.
p .card-body: Poor hierarchy and typography made dense opinions hard to read and navigate.
p .card-num: 03
h3 .card-title: Efficiency.
p .card-body: Research sessions sprawled across dozens of tabs that quickly became unmanageable.
p .card-num: 04
h3 .card-title: Earning Trust.
p .card-body: Reputations were on the line, so attorneys were slow to bring a new tool into their workflow.
p .era-tag: ACT 1 · PRE-LLM · CASETEXT · CARA

Speaker notes:
- Finding and reading were the core research problems. Staying focused was the next one: a single research session could sprawl across dozens of tabs until it was unmanageable. - Trust sat underneath all of it. Attorneys put their reputations on every brief, so a new tool had to prove itself before anyone would rely on it. - The rest of era one follows this order: help them find, help them read, keep them focused, and earn their trust.

### Slide 6: process1

p .eyebrow: THE PROCESS
h2 .title: Getting Close To How Attorneys Actually Research.
p .lede: I started as the solo designer, then hired our second designer as we raised our next round.
p .card-num: 01
h3 .card-title: Listen.
p .card-body: 1:1 sessions with attorneys, backed by deep legal knowledge on the team and access to big firms.
p .card-num: 02
h3 .card-title: Shadow.
p .card-body: Sat in on Westlaw and Lexis walkthroughs, capturing screenshots and mapping real research flows.
p .card-num: 03
h3 .card-title: Iterate.
p .card-body: Worked directly with leadership and engineering to test ideas and validate them fast.
p .era-tag: ACT 1 · PRE-LLM · CASETEXT · CARA

Speaker notes:
- For context on scale: I was the only designer for a long stretch, then hired a second designer while we were raising our next round. So this process had to be lean. - Research started with 1:1 conversations with attorneys. We had a lot of institutional legal knowledge on the team and access to big law firms, so we could get in front of real users quickly. - I shadowed product walkthroughs of Westlaw and Lexis, took screenshots and watched how attorneys actually moved through their research, taking notes the whole way. That's where the competitor research on the previous slide came from. - From there I worked directly with leadership and engineering. Short loops: design it, put it in front of attorneys, learn, adjust.

### Slide 7: cara

p .eyebrow: HELLO WORLD
h2 .title-split: The First "AI" Assistant.
li: Upload a brief, memo or rough draft
li: Finds relevant cases it doesn't cite
li: Catch gaps before opposing counsel does
[image 51db73ae831d4f07c92fad4424ef8486] alt: CARA upload screen reading Hi, meet CARA, with a drag a brief here drop zone
p .era-tag: ACT 1 · PRE-LLM · CASETEXT · CARA

Speaker notes:
- CARA was the hook. Instead of asking attorneys to learn a new search language, we let them start from the document they already had with no LLM. 

- This was citation analysis and ML ranking doing the heavy lifting. 

- Attorneys don't want a black box. The model does the first pass, but they keep control of the scope with contextually aware filters.

### Slide 8: community

p .eyebrow: MACHINE LEARNING + DATA SCIENCE
h2 .title-split: Find The Needle In The Haystack.
li: Page through CARA's results in place
li: Expert commentary beside every case
li: Secondary sources add context
[image 7c2968f8fd328cf0750754e0aac2c964] alt: A Casetext case page with the CARA results bar showing case 3 of 117 with previous and next controls, summaries from subsequent cases, and insights and citing cases in the side panel
p .era-tag: ACT 1 · PRE-LLM · CASETEXT · CARA

Speaker notes:
- Once CARA surfaces the cases, the legal community helps attorneys understand them. Summaries from subsequent cases, expert commentary and secondary sources add multiple lenses of context

- Community was the trust lever. Attorneys trust other attorneys, so putting expert commentary right next to the case helped earn trust in the platform itself.

### Slide 9: keypassages

p .eyebrow: DESIGN FOR EARNING TRUST
h2 .title-split: Key Passages.
li: Highlights the most cited passages
li: Click to reveal the sources citing it
li: Context without leaving the case
p .btn: View The Case Study →
[image da2e65c9fea99cd37047f8bd904d1717] alt: Highlighted key passages revealing related secondary sources
p .era-tag: ACT 1 · PRE-LLM · CASETEXT · CARA

Speaker notes:
- Data science found the passages other courts and sources cite most, and the UI highlights them right in the opinion. 

- Today you'd ask an LLM to summarize the case. Back then the "summary" was the community's citation behavior, made visible. 

- The UI reacts to what you're doing instead of throwing modals and dropdowns at you letting you access the most relevant part of a secondary source in place and judge its value in seconds without losing your place in the case.

## Section: Casetext results and the acquisition handoff


### Slide 10: faster

p .eyebrow: THE RESULTS
h2 .title: Research Was Faster On Casetext.
p .big-stat: 3.18x
p .stat-label: More efficient, a 213% productivity increase.
p .card-body: Westlaw and LexisNexis
p .card-title: 14+ min
p .card-body: Casetext
p .card-title: 4:40 min
p .era-tag: ACT 1 · PRE-LLM · CASETEXT · CARA

Speaker notes:
Same research task, two tools. That gap is what got attorneys to take the risk of switching.

### Slide 11: growth

p .eyebrow: TRACKED METRICS
h2 .title: Strong growth led to the next funding round.
h3 .card-title: New Users.
p .card-sub: Monthly new users, from under 40K to over 90K. Jan 2015 to Feb 2016.
h3 .card-title: Traffic Share.
p .card-sub: Casetext took 57%, ahead of Fastcase, Bloomberg Law, Casemaker and Ravel Law.
h3 .card-title: Community Contributions.
p .card-sub: From roughly 25K to over 500K in six months. Sep 2015 to Feb 2016.
p .era-tag: ERA 01 · PRE-LLM · CASETEXT · CARA

Speaker notes:
- Design wasn't just making the product experience better, it was moving the business.

## Section: Era 02, post-LLM: Cicero AI contract review


### Slide 12: era2

p .divider-num: Act 2
p .eyebrow-light: ACT 2 · POST-LLM · CICERO · AI CONTRACT REVIEW
h2 .statement: The Machines Learned To Read (And Write Back).
p .lede-light: Same lawyers, same fear of getting it wrong, but now the AI can draft the language itself, so the design job is keeping the attorney in charge of it.

Speaker notes:
- Fast forward past ChatGPT. Now the model can read a full contract and write replacement language on its own. 

- That's an advantage and a liability at the same time, especially for people whose names go on the document.

### Slide 13: challenge2

p .eyebrow: THE CHALLENGE
h2 .title: Two Constraints Shaped Everything.
p .card-num: 01
h3 .card-title: Inside Microsoft's Walls.
p .card-body: Designing within Word's limits, before we knew what was technically feasible.
p .card-num: 02
h3 .card-title: A Team Across Time Zones.
p .card-body: Fully remote and global, run on Zoom reviews and organized async feedback.
p .era-tag: ACT 2 · POST-LLM · CICERO · AI CONTRACT REVIEW

Speaker notes:
- Two constraints shaped the whole project. - First, building inside Microsoft Word. Living in Word meant working within the Microsoft ecosystem, and a lot of the UX ideas we had, we honestly didn't know if we could pull off. So I was developing the prototype at the same time engineering was parsing out what was technically feasible. That took a lot of check-ins, and a willingness to redesign when the answer came back "not in Word." - Second, the team was fully remote and distributed globally. I presented a lot over Zoom and kept asynchronous communication and feedback organized, so decisions didn't stall between time zones. - That second one is how I'd expect to work at Clio too, so it's a muscle I've already built.

### Slide 14: process2

p .eyebrow: THE PROCESS
h2 .title-split: From Everyday Contracts To Collective Bargaining.
li: Huddles with former attorneys on the team
li: Interviews with Fortune 500 General Counsels
li: Fast loops with leadership and engineering
[image c83f6683e610d40709c3bbaaa4393367] alt: The Cicero panel docked inside Microsoft Word, asking the attorney to select a playbook for a master service agreement
p .era-tag: ACT 2 · POST-LLM · CICERO · AI CONTRACT REVIEW

Speaker notes:
- First look at Cicero: this is the plugin docked right inside Word, with the attorney picking a playbook for the contract. - The research rhythm felt familiar from Casetext. We had a lot of former attorneys on the team, so I could huddle with them any time I needed a gut check. - I also interviewed General Counsels at Fortune 500 companies about what they expected from their legal teams, as we took on everything from standard contracts to collective bargaining agreements, which are a whole different level of complexity. - Same as Casetext, I worked directly with leadership and engineering to iterate and validate quickly, testing what Word could support as we went, just with a much more powerful model on the other side.
- THE APPROACH, four principles came out of that research: 01 In Word, meet attorneys where the drafting already happens. 02 Playbooks, ground the model in domain specific legal playbooks. 03 Risk, sort what the AI finds into clear risk categories. 04 Review, every suggested edit waits for an attorney's approval. - Notice how these rhyme with the Casetext challenges: discover, understand, stay focused, earn trust. Different machine, same job. - On playbooks: instead of narrowing results like a filter did at Casetext, you're narrowing the model's judgment.

### Slide 15: risks

p .eyebrow: ASSESSING RISK
h2 .title-split: Risk, Sorted By Category.
li: AI assesses the full contract
li: Risks grouped and rated
li: Severity readable at a glance
[image 12f2c1a8509b84a7a2d2765b5eeae3d0] alt: Assessed risks list grouping the contract's issues into rated categories
p .era-tag: ACT 2 · POST-LLM · CICERO · AI CONTRACT REVIEW

Speaker notes:
- With a playbook and summary type picked, Cicero returns its risk analysis grouped by category. - Each category carries a severity, so a lawyer knows where to look first instead of reading top to bottom. - Same instinct as Key Passages at Casetext: show people where to look, don't make them hunt.
- FLAGGED LANGUAGE: opening a category drills into the clauses that matter, with the exact language Cicero flagged highlighted in the document. Each flag comes with a suggested edit, and the lawyer can add their own context so the AI understands the deal better. - That context box is the LLM-era luxury. At Casetext the model couldn't take notes from you.

### Slide 16: context

p .eyebrow: TALKING BACK
h2 .title-split: Lawyers Steer The AI In Plain English.
li: Every risk comes with a suggested fix
li: Add context in their own words to refine
li: The AI redrafts based on approval
[image 3ef32fb743de148ac3475a026c91fea7] alt: A payment terms risk with its suggested mitigation, and a lawyer's typed instruction to replace the limitation on liability with language used with a prior supplier
p .era-tag: ACT 2 · POST-LLM · CICERO · AI CONTRACT REVIEW

Speaker notes:
- This is the moment that couldn't exist in era one. - Open a risk and you get the clause, the issue, an explanation and a suggested mitigation. Then the lawyer can just tell the AI what they know: "we've had damages with prior contracts, use the liability language from supplier X." - At Casetext the model couldn't take notes from you. Here the attorney's judgment goes straight into the draft, which is exactly how you keep the machine in its lane.

### Slide 17: redlines

p .eyebrow: REVIEW REDLINES
h2 .title-split: Accept A Fix, Get A Redline.
li: AI drafts new language
li: Accepting redlines the contract
li: Attorneys keep the final say
p .btn: View The Case Study →
[image db4e6e703aa21165bceebd1c25747c4e] alt: Generated redlines in the Cicero panel, with an accepted change tracked in the Word document
p .era-tag: ACT 2 · POST-LLM · CICERO · AI CONTRACT REVIEW

Speaker notes:
- This is the payoff moment. - Cicero writes replacement language, and when the lawyer accepts it, the change lands in the doc as a tracked redline. - Nothing changes without the attorney clicking accept. - If there's time, click through to the full case study on my portfolio, which has the prototype video showing the whole flow live.

### Slide 18: outcome2

p: THE OUTCOME
h2: Building In Word Lowered The Bar To Yes.
p: A new AI platform.
p: Another vendor to approve, another tool to learn, another place for contracts to live.
p: AI inside Microsoft Word.
p: Fewer hurdles to approve it, and nothing new for attorneys to learn.
p: ACT 2 · POST-LLM · CICERO · AI CONTRACT REVIEW

Speaker notes:
- I was a contractor on Cicero, so I never saw the usage numbers. 

- What we did hear, consistently, was that the choice to integrate with Word instead of building a whole new AI-powered contract management platform was an advantage. It lowered the number of hurdles companies had to clear for compliance and adoption. 

- That decision came straight out of the research: meet lawyers where they already work.

## Section: Close: what changed between eras and what stayed put


### Slide 19: thenvsnow

p .eyebrow: THEN VS NOW
h2 .title: What Changed, And What Stayed Put.
th .th-blue: ACT 1 · CASETEXT · CARA
th .th-orange: ACT 2 · CICERO · AI CONTRACT REVIEW
td .rowlabel: The machine
td: ML and data science rank and surface cases
td: An LLM reads the contract and drafts language
td .rowlabel: Where it lives
td: A research platform of its own
td: Inside Microsoft Word
td .rowlabel: What the lawyer brings
td: A brief, memo or rough draft
td: A contract plus a playbook
td .rowlabel: How we earned trust
td: Sources and expert commentary beside the case
td: Every redline waits for attorney approval

Speaker notes:
- The bottom row is the one I care about. In both eras the design work that mattered most was making the machine accountable to the expert.

### Slide 20: close

p .eyebrow: THE THROUGHLINE
h2 .title: Good Design Is How AI Earns Attorney's Trust.
p .lede: Ranking citations or drafting redlines, the job was the same: make it omni present, smart enough to know when and what to suggest, and leave the final call with the expert.
p .card-num: 01
p .card-title: The best AI stays invisible until you need it.
p .card-num: 02
p .card-title: Always show your sources.
p .card-num: 03
p .card-title: The experts make the call.

Speaker notes:
- Three takeaways that held up across both eras, whether the AI was a citation graph or a large language model. - Happy to dig into CARA, the reading experiance, or the Cicero redline flow if there's time. - Leave the contact line up for questions.

## Section: Looking ahead: where AI in legal tech goes next


### Slide 21: future

p .eyebrow-light: THANK YOU
h2 .statement: Where can we go next?
p .lede-light: First it could find missing relevant cases, then it could draft contracts and suggest redlines. Now with the more AI can do, the more we need to do to design and maintaine trust.
p .byline: Bernardo Garcia · www.bellwetherdesigns.io · hello@bellwetherdesigns.io

Speaker notes:
- One last look forward. Era one, the AI ranked and surfaced. Era two, it reads and writes. Era three is already showing up: AI that takes on whole tasks, start to finish. - A few places I think legal tech goes from here: agents that run an entire contract review, systems that remember how a specific firm negotiates, and reasoning an attorney can audit line by line instead of taking on faith. - Every step up in capability raises the same design question we've been answering all along: how do you keep the attorney in charge? That's the problem I want to keep working on. - Open it up for questions.
