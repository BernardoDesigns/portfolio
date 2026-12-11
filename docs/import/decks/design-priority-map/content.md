# Priority Map case study v2

Source deck: https://claude.ai/artifact/TRVXyC1EDVPxi6i56J2XWL


## Section: The problem: roadmaps get traded in one room, and most of the evidence never gets there.


### Slide 1: cover

[image b5a069abb2ba5e2756138513598a41e0 bg] alt: 
p .mono: Bernardo Garcia · For Clio Product Design
p .eyebrow: Product development · AI-Driven Priorities
h1 .cover-q: Confidence in Your Roadmap.

### Slide 2: horse

[image b5a069abb2ba5e2756138513598a41e0] alt: 
p: the common ritual
h2: Horse Trading Sessions: 
AKA quarterly product planning.
h3: Each Team Brings a List
p: Ranked asks, rough effort sizes and a fixed capacity.
h3: Give Here to Get There
p: “If sales takes the reporting dashboard this quarter, product drops the custom export.”
h3: A Scope Everyone Agreed To
p: Each team knows what was given up, and why.

Speaker notes:
Horse trading is a negotiation. Multiple company functions each debate over a ranked list and a fixed capacity, and trade until the plan fits.  My seat: the company’s first design voice.

### Slide 3: room

[image b5a069abb2ba5e2756138513598a41e0 bg] alt: 
p .eyebrow: The problem
h2 .headline: Crucial evidence for a trade never got considered.
p .mono: Challenge
p .claim: Good arguments, not real data tended to win.
p .mono: Opportunity
p .claim: Use customer and company data to synthesize stronger signals.
p .mono: Proposal
p .claim: A priority map everyone sees before the session. People still decide.

Speaker notes:
Land on the challenge and the opportunity.
Keep the challenge general, a pattern you’ve seen. Don’t pin it on one session.

Click: the proposal appears.
Better prep for the room, not a replacement for it.
The map goes into horse trading. It doesn’t replace it.

An internal AI tool that helps decide what’s right to build. Not one that decides.

### Slide 4: stakeholders

[image b5a069abb2ba5e2756138513598a41e0] alt: 
p: the approach
h2: 3 teams had evidence no one saw.
h3: I Met With Every Stakeholder
p: I was the company’s first designer reporting to the CPO. There was no Product Manager, so I met with the heads of Sales, Marketing, Customer Success and Engineering.
h3: Customer Success, Sales and Engineering Had Valuable Data
p: Every customer ask logged in Notion, 
in their own words. Sales knew how much each customer or prospect's deal was worth. A log of previous engineering sprints for scope and bandwidth. 

None of it was being used.
h3: Team Bandwidth Was a Guesstimate
p: I briefed the head of engineering on the concept. He opened Notion and Linear to Claude through MCP to get the data that was missing.

Speaker notes:
This is how I found the problem, and who I built the answer with.

The Chief Product Officer defined the roadmap with other leadership voices.

The company had never had a designer. They brought me on as a consultant to unify the product and be its design voice. Before that, an outside agency did the design work. The agency tended to pass the CPO’s requests straight through instead of turning them into design decisions.

First thing I did: met with every stakeholder and asked how product choices were being made.
There was no PM yet. The CPO was making every product decision.

The teams that mattered most:
Customer success and Sales. They kept the feedback database in Notion. A treasure trove, and it wasn’t being used for the roadmap.
Engineering. The head of engineering had recommended me for the role. I briefed him on the concept, and he gave me access to the Notion and Linear MCP connectors.

The map was a way to put that data in front of the leaders making the calls.

Next slide: what that database looked like.

### Slide 5: insight

[image b5a069abb2ba5e2756138513598a41e0 bg] alt: 
p .eyebrow: The deltas
h2 .headline: Tapping into customer & team data.
p .bignum: 197
p .body: pieces of customer feedback, tagged by surface, customer, priority and potential monetization + a log of past engineering throughput.
[image ad9248352f4869a023c09b84d4fd9a9b] alt: Notion logo
[image 36a26578dbc3c20045e27ab32b1516d3] alt: Linear logo
p .db-title: Customer Feedback
p .db-meta: 197 records · 12 properties
p: Subject
p: Customer name
p: Products
p: Status
p: Priority
p: Request date
p: Natural-language search..
p: Cedarpoint Capital
p: Recall
p: Under review
p: High
p: Dec 13, 2025
p: Action items list tasks but..
p: Foundry Labs
p: Brief
p: Triaged
p: Medium
p: May 24, 2026
p: Six-person diligence calls..
p: Cedarpoint Capital
p: Capture
p: Under review
p: High
p: Feb 3, 2026
p: We forget to add the note..
p: Tessellate Design
p: Connect
p: Triaged
p: Medium
p: Mar 20, 2026
p: Audit log of admin actions
p: Admin
p: Under review
p: Medium
p: Oct 29, 2025
p: Reduce background noise..
p: Lumen Therapeutics
p: Capture
p: Under review
p: Low
p: May 10, 2026
p: Data residency options
p: Birchwood Advisory
p: Admin
p: New
p: High
p: Sep 10, 2025
p: Search by decision, action,..
p: Foundry Labs
p: Recall
p: Under review
p: Low
p: Jan 24, 2026

Speaker notes:
Stars before constellations.

Every record was there. None of them connected.

The lit row is one real record from the demo’s data. The table shows six of its twelve fields, the same fields as the original database. They’re Atrium records, so the names are synthetic.

Don’t call the data unstructured. Each record is tidy. What was missing was any link between records.
197 records carry 107 different subjects, and nothing says two of them ask for the same thing.

Not a data problem, a seeing problem.

These fields come back on Exhibit G: they’re what feeds the meters.

### Slide 6: atrium-one

[image b5a069abb2ba5e2756138513598a41e0] alt: 
p: the solution
h2: I built a tool for the real problem and invented a proxy for the story.
p: Atrium is a fictional meeting notes platform for highly regulated enterprises. All of the demo’s data is synthetic, directly modeled from the original tool’s data sets.

Speaker notes:
I built the original for a real company. Their data is under NDA, so Atrium is the proxy company.

What’s real: the problem, the shape of the data and a roadmap decided in a horse-trading room. 

How the proxy was made, and the five surface colors, live in Exhibit H.

### Slide 7: rules

[image b5a069abb2ba5e2756138513598a41e0] alt: 
p: how to read the map
h2: The Rules of the Map.
p: 01 · The item
h3: One Dot, One Customer Need
p: Several accounts asking for the same underlying thing, grouped from 197 feedback records. The bigger the dot, the more accounts are asking.
p: 02 · The axes
h3: Up Is Impact. Right Is Effort.
p: Impact is 55% mission fit and 45% customer demand. Effort is engineering’s number. Up and to the left is the Sweet Spot.
p: 03 · The user
h3: Built for the Planning Room
p: The leaders who trade the roadmap each quarter. Their decision: which needs earn roadmap time. Same evidence for every voice, and people still make the call.

Speaker notes:
Before I open the tool, the three rules of the map. This is the model underneath it.

One. Each dot is one customer need, a cluster. The raw material is 197 records from the customer feedback database: feature requests, bugs and prospects saying we’d buy if you had this. A cluster is several accounts asking for the same underlying thing. The top one is 12 accounts who want action items with real owners. Dot size is accounts asking.

How a cluster gets made: the sorter proposes matches by similarity. The clerk reads each proposed match and says same request, different or unsure. Only same joins. Mission fit is a separate step that scores the cluster after it exists.

Two. Vertical is impact, horizontal is effort. Impact is 55% mission fit and 45% demand. Demand is accounts asking, a prospect weight, severity and recency. Effort is engineering’s number, graded from similar shipped work. Up and to the left is the Sweet Spot.

Three. Who uses it: the leaders in the quarterly planning room. Their decision: which customer needs earn roadmap time this quarter. It never replaces the meeting. It gives every voice in the room the same evidence. The AI narrows where to look. People still make the call.

Atrium is the stand-in. The original ran on a real company’s Notion and Linear data. Mission fit, the sorter and clerk, and triage were added in the Atrium rebuild.

### Slide 8: scenario

[image b5a069abb2ba5e2756138513598a41e0] alt: 
p: The hypothesis
h1: The best evidence should win.
p: The recommendation. It holds still the whole session.
p: Accounts asking 12
p: Mission fit 9
p: Engineering effort 3
p: Potential impact 9.5
h3: Two-way CRM sync
p: A fair ask. Three of the five are prospects.
p: Accounts asking 5
p: Mission fit 3
p: Engineering effort 7
p: Potential impact 4.6
h3: Speaker labels
p: Same demand, and customers say why in their own words.
p: Accounts asking 5
p: Mission fit 9
p: Engineering effort 3
p: Potential impact 7.6
p: The AI Pick
p: Sales Pushes Hard
p: CX Makes a Quieter Case
h3: Action items that assign owners

Speaker notes:
Not the best argument.

## Section: The live demo, run as a horse-trading scenario.


### Slide 9: demo

[image b5a069abb2ba5e2756138513598a41e0 bg] alt: 
p: The demo
h2: Let’s see how it all works.
p: Let's Go
p: prioritymap.bellwetherdesigns.io
[image 4e9350bc59cfe917d098d65a604605bd] alt: First load of the Priority Map: the banner shows the recommended priority, Action Items That Actually Assign Owners, and the whole map is lit.

Speaker notes:
Demo: https://prioritymap.bellwetherdesigns.io/

### Slide 10: qa

[image b5a069abb2ba5e2756138513598a41e0] alt: 
p: questions
h2: Things you may be wondering.
p: Working With AI
li: What would you never let the AI decide?
li: Where don’t you trust the AI, and how do you check it?
li: What did the AI get wrong that you caught?
p: Design Calls
li: What did you build and throw away?
li: Why can’t anyone override the recommendation?
li: Why is one bar hot and six gray?
p: Beyond the Demo
li: How could this apply to Clio Bench?
li: With one day instead of a week, what would you cut?
li: How did you build it, and what did the AI do?

Speaker notes:
Working With AI

1. What would you never let the AI decide? 
Adding a new emerging theme, even if the mission fit score is high.
Not the algorithm itself. It can write and run it, but never architect it.

2. Where don't you trust the AI, and how do you check it?
A confident verdict after just one pass. The similarity model was confident about 28 matches. A second AI read agreed with only 6 of them. I commonly use two agents with different objectives to keep both honest and avoid hallucinations.

3. What did the AI get wrong that you caught?
Its summaries started editorializing about effort, things like "cheap to ship." That's engineering's call. I trimmed it out and added a rule to the prompt so a rerun doesn’t put it back. [Bernardo: confirm this is how you fixed it, or say how.]

Design Calls

1. What did you build and throw away?
The version I threw away: a 31-card queue where a person confirmed every unsure call. Using it felt like work. A person confirming “leave it off” makes no decision.

2. Why can’t anyone override the recommendation?
I built a PM override first and took it out because why them and not engineering or sales? If overrides were allowed the tool just amplifies the loudest voice again.

3. Why is one bar hot and six gray?
Why gray: one gradient per card. The answer is hot, the working is quiet.

Beyond the Demo

1. How could this apply to Clio Bench?
Attorneys need to win. Judges need to be right. This tool shows the evidence for a recommendation and cuts against just a good argument with evidence everyone can see and check.

2. With one day instead of a week, what would you cut?
Two axes: how reversible is it, and how much trust is riding on it. Cut polish (surface filters, search functionality).

3. How did you build it, and what did the AI do?
My own design studio setup, Atelier, handled the build and tests. Claude did the data prep, the deck and the drafting. Atelier came in again for a spec and for crits.
What I did: Confirmed the visual design and UX calls. I threw out the queue, took out the override, cut the match score from the card.


Just in case:
What would you measure to know it's working?

Overrules and promotes. They tell you whether the confidence lines are in the right place.

If the roadmap always matches the map, that's not success. That would mean the customer data isn't providing a different lens.

## Section: The exhibits: six panel states the demo didn't open, one point each.


### Slide 11: appendix

[image b5a069abb2ba5e2756138513598a41e0 bg] alt: 
h2 .headline: Appendix
p .from: Exhibit A
p .to: The Architecture
p .from: Exhibit B
p .to: The Sorter and the Clerk
p .from: Exhibit C
p .to: Omitted by AI
p .from: Exhibit D
p .to: Promoting Issues
p .from: Exhibit E
p .to: Calculating Impact
p .from: Exhibit F
p .to: Calculating Effort
p .from: Exhibit G
p .to: Ranking Algorithm
p .from: Exhibit H
p .to: The Proxy Company
p .from: Exhibit I
p .to: Glossary of Terms

### Slide 12: engine

[image b5a069abb2ba5e2756138513598a41e0] alt: 
p: Exhibit A · The Architecture
h2: Using AI to build the algorithm.
p: I worked with Claude to find the building blocks: what goes in, who owns each input, and how much each one weighs. Then two agents turned raw feedback into clusters, and the algorithm plotted them on the map.
h3: Customer Feedback
p: Every request, tagged by surface and kept in the customer’s words.
p: Source Notion, through MCP
p: Records 197
p: The AI Creates the Clusters
h3: Company Profile and Mission
p: What the company is trying to be, and what isn’t its focus.
p: Source One written profile
p: Pillars 3
p: The Algorithm Scores Mission Fit
h3: Engineering Effort
p: How much work each cluster is, graded from similar shipped work.
p: Source Linear, through MCP
p: Scale 0 to 10
p: The AI Proposes a Baseline
p: Customer Success Owned It
p: Leadership Wrote It
p: Engineering Executed It

### Slide 13: ai-stops

[image b5a069abb2ba5e2756138513598a41e0] alt: 
p: Exhibit B · the sorter and the clerk
h2: Multiple agents working together confirmed a cluster.
p: 01 · The Sorter
p: A similarity model proposes matches by wording alone. It was confident about 28.
p: 02 · The Clerk
p: A second AI agent checks each match: same, different or unsure. Scored against company mission. 
It agreed on 6 of the 28.
[image 00c45411a4aa8e7e8f7b735777670d44] alt: The Follow-Up Email Drafts card with Customer Signal Sources open: 7 accounts total, 3 added on a second pass. Four direct matches, then a Correlated request, Draft a Chat-Ready Recap, with three accounts and the reason: a post-call follow-up draft, just sent to chat instead of email.

Speaker notes:
Exhibit B. Three AI steps build the map.

First, Claude grouped 47 of the 197 records into 11 starting clusters. No person grouped them.

Second, the sorter. It’s a small similarity model. It scores how alike the wording is for the other 150 records, fast, and that’s all it does. It was confident about 28 matches.

Third, the clerk. It’s a second AI read, by Claude. It reads each proposed match and answers: same request, different, or unsure. Only a “same” joins the map. It agreed on 6 of the 28 the sorter matched.

The line: the sorter was confident about 28 matches and the clerk confirmed 6. Confidence alone never joins a cluster.

Say “a second read,” never “a human reviewer.”

### Slide 14: omitted

[image b5a069abb2ba5e2756138513598a41e0] alt: 
[image 88d05730e211c7b480a6b68a701e0e32] alt: Triage on Omitted by AI, 13 requests the AI kept off the map. The card for Capture In-Room and Remote Attendees Evenly is kept separate from Offline Capture, with Why the AI Left It Out, How Similar It Looked at 9.9, the accounts asking and an Overrule: Add to Cluster button.
p: Exhibit C · omitted by AI
h2: When the AI isn’t sure, it leaves it off and says why.
p: 03
h3: One click to overrule, one to undo
p: Nobody works a queue. A person steps in when they choose to.
p: 02
h3: The near-miss: a 9.9, and still a different request
p: The Sorter read “Capture In-Room and Remote Attendees Evenly” and scored 9.9 for Offline Capture. But it was about audio balance, not connectivity.
p: 01
h3: 13 requests matched, then kept off
p: The Sorter matched 10 requests and the Clerk wasn’t sure about 3. So the map didn't change.

Speaker notes:
13 requests, 31 records, got matched to a cluster and then kept off it. The second read called 10 a different request and wasn’t sure about 3. Both end the same safe way: the map doesn’t change.

Read the card on screen. “Capture In-Room and Remote Attendees Evenly,” kept separate from Offline Capture. “How Similar It Looked” reads 9.9. The reason: it’s about audio balance between people in the room and online, not losing connectivity.

If confidence had decided, the map would have been confidently wrong and nobody would have known.

Each card has one action, “Overrule: Add to Cluster,” in the color of the cluster it would join, with Undo. That’s where a person steps in.

### Slide 15: docket

[image b5a069abb2ba5e2756138513598a41e0 bg] alt: 
p .eyebrow: Exhibit D · Promoting Issues
h2 .headline: AI can surface and flag. The judgment comes from the expert.
p .mono: 01
h3: Claude built the starting map
p .body: Its first grouping put 47 of the 197 records into 11 starting clusters. No person grouped them.
p .mono: 02
h3: After that, the AI adds evidence or keeps things off
p .body: 17 more records joined a cluster on a second read against the company's mission. 13 requests stayed off, each with a reason and one click to overrule.
p .mono: 03
h3: Only a person adds a new priority
p .body: The AI found emerging themes nobody had named. None is on the map until someone adds them.
[image bedeebe52a53cf11bb0e2015efff65b0] alt: Triage on Emerging Themes after one promote. Flag Low-Confidence Transcript Segments reads On the map under Capture, with Undo, and 16 themes no cluster covers yet remain, each with a Promote to the Map button.

Speaker notes:
Exhibit D. Triage again, on Emerging Themes, one click after a promote.
The top line on screen: “Flag Low-Confidence Transcript Segments. On the map under Capture.” with Undo. The count went from 17 to 16. A person did that, not the AI.

The set line, said the same way every time:
“Claude built the starting map. After that, the AI can add evidence or keep things off, and only a person adds a new priority.”

The starting map: Claude’s first grouping put 47 of the 197 records into 11 starting clusters, and plotted them. No person grouped them.
[Bernardo: how you checked the first grouping.]

Adding evidence: when the second read says “same,” a request joins a cluster that’s already on the map. The dot was there. It just gets more accounts behind it.
That’s how Action items went from 5 accounts to 12.

Keeping things off: 13 requests (31 records) were matched and then kept off the map. Each shows “Why the AI Left It Out.” “Overrule: Add to Cluster” puts one in, and Undo takes it back out.

A new priority: the 17 emerging themes are listed in Triage, off the map. A theme becomes a dot only when a person clicks “Promote to the Map.”

Why the split: adding a request changes how strong a priority looks. Adding a dot changes what the room is choosing between.

The courtroom version, if you use it: once the docket is set, the AI can file exhibits under open cases. Only a person opens a new one.
Keep it honest: nobody approves each piece of evidence. The AI adds it on its own, shows its reason, and a person can overrule. Don’t say a person admits every item.

For Clio: attorneys need to win, judges need to be right.
The AI can surface and flag. Anything that reads like a conclusion a judge would sign comes from the judge.

Nobody works a queue. A person promotes a theme or overrules a call when they choose to.

### Slide 16: mission-fit

[image b5a069abb2ba5e2756138513598a41e0] alt: 
p: Exhibit E · Calculating Impact
h2: What factors into the rank?
p: Leadership writes the mission. The algorithm plots each cluster on customer demand and on fit with that mission.
th: Cluster
th: Fit
th: Demand only
th: With mission
th: Change
td: Action items that assign owners
td: 9
td: 9.5
td: 9.5
td: same
td: SSO and audit trail
td: 10
td: 8.3
td: 9.4
td: ▲ 1.1
td: Speaker labels
td: 9
td: 5.6
td: 7.6
td: ▲ 2.0
td: Retention controls
td: 9
td: 3.8
td: 6.8
td: ▲ 3.0
td: Granular sharing
td: 9
td: 3.5
td: 6.6
td: ▲ 3.1
td: Follow-up email drafts
td: 5
td: 7.7
td: 6.4
td: ▼ 1.3
td: Two-way CRM sync
td: 3
td: 6.3
td: 4.6
td: ▼ 1.7
td: Calendar auto-join
td: 2
td: 2.8
td: 2.4
td: ▼ 0.4
[image 7df35c28f3a4d7710f2958b40c39ecec] alt: The side panel open on the Two-Way CRM Sync card: Potential Impact 4.6 out of 10, then six gray meters with Mission Fit 3.0 first and Engineering Effort 7.0 under it.

Speaker notes:
Exhibit E. The card is CRM sync, a sales ask.

Two customers and three prospects want it. Mission Fit is a 3.0, and the last sentence of the paragraph says why: it pulls Atrium toward being a sales tool, which the profile says is not the focus.

On demand alone it’s a 6.3. With the mission it’s a 4.6. Find its row in the table.

Demand, in plain words: how many accounts ask, how many of them are prospects, how severe, how recent. Prospect weight = 1 + 0.5 × prospects ÷ accounts.

### Slide 17: effort

[image b5a069abb2ba5e2756138513598a41e0] alt: 
p: Exhibit F · Calculating Effort
h2: Engineering effort was scored from real Linear data.
[image 03a894adb334c0305d046baca1a354a4] alt: Two-Way CRM Sync card: the Engineering Effort meter at 7.0.
h3: Similar Shipped Work
p: Actual engineer-weeks. Take the median.
h3: Risk Multipliers
p: Sick leave, staff turnover.
h3: The Engineer Confirms
p: Or changes it, with a reason.
h3: A 0 to 10 Score
p: Easy to read and the data to defend it.

Speaker notes:
Exhibit F. The strip is one meter from the CRM sync card, inside “How This Was Scored,” right under Mission Fit.

On screen: the meter shows the score only, “Engineering Effort 7.0.” The confidence (CRM sync: 0.65, Medium) is for the talk and Q&A, not the screen.

Why this slide: effort is half of the map, and it’s the one input fictional data can’t prove. So show the model.

The original: effort came from engineering’s work in Linear, through Linear’s MCP connector. The customer data came from Notion.
This four-step model is how I’d grade it now.
[Bernardo: if the original turned Linear data into a score differently, say how.]

How it works:
Engineer-weeks are actuals from the issue tracker, not original estimates.
The AI gathers the evidence and does the math. Engineering owns the number.
Confidence uses the same 0.75 and 0.45 lines as matching.

The line for the room:
CRM sync isn’t only a 3 out of 10 on mission fit.
It’s also the Connect team’s roadmap time for most of a quarter, on the least certain estimate of the three asks.

In this rebuild, no real team sized anything.

### Slide 18: ex-score

[image b5a069abb2ba5e2756138513598a41e0 bg] alt: 
p .eyebrow: Exhibit G · ranking algorithm
h2 .headline: Every score shows its work.
p .lead: One hot bar for the answer. Six gray meters for how it got there, each fed by something a person owns.
p .to: Mission Fit · The algorithm calculates it
p .to: Engineering Effort · Linear was the source
p .to: Customers Asking · Notion was the source
p .to: Prospects Asking · Notion was the source
p .to: Severity · Notion was the source
p .to: Recency · Notion was the source
[image d69172396ac7dd0a5fe4ff16809623a8] alt: The side panel open on the Speaker Labels card: the summary, Potential Impact 7.6 out of 10 on one gradient bar, then How This Was Scored with six gray meters: Mission Fit 9.0, Engineering Effort 3.0, Customers Asking 3, Prospects Asking 2, Severity 9.4, Recency 7.6.

Speaker notes:
The point: the meters aren’t the AI’s opinion. Four of them come straight from fields the customer team already fills in. Remember the raw record: customer name, prospect name, priority, request date.

Mission Fit is the one that doesn’t come from a field. Leadership writes the mission, the AI applies it, and the reason closes the paragraph.

Engineering Effort comes from engineering. Linear in the original. No tracker in this rebuild.

The math, yours to say, not on screen: impact is 55% mission fit and 45% demand. Demand is accounts asking, times a prospect weight, severity and recency, as a share of the most-asked-for item.

Severity is the average priority of the records. 

Recency comes from the request dates.

Prospects count a little extra, because a request can decide a deal.

Each meter has an info icon. That’s the one place the UI explains itself, and only on demand.

### Slide 19: proxy

[image b5a069abb2ba5e2756138513598a41e0] alt: 
p: Exhibit H · Atrium, The Proxy Company
h2: How the proxy was made.
p: 01
p: I wrote Atrium’s profile: mission, customers and surfaces.
p: 02
p: One Claude prompt transformed the real data into synthetic data: same themes, new names, nothing proprietary.
p: Five product surfaces, one color each
p: Capture
p: Recall
p: Brief
p: Connect
p: Admin

Speaker notes:
Exhibit H. How Atrium, the proxy company, was built.

01: I wrote the company profile first: mission, customers, the five surfaces. Mission fit is scored against it.
02: One Claude prompt turned the real feedback into synthetic feedback. Same themes, new names, nothing proprietary.

The five colors are the five surfaces. They're the only color on the map.

### Slide 20: glossary

[image b5a069abb2ba5e2756138513598a41e0 bg] alt: 
p .eyebrow: Exhibit I · Glossary of Terms
h2 .headline: The words on the map, in plain terms.
p: Cluster
p: Feedback records that ask for the same thing, grouped into one request. Each cluster is one dot on the map.
p: Potential Impact
p: A cluster’s score out of 10: mission fit and customer demand combined. It sets how high the dot sits.
p: Mission Fit
p: How well a request fits the company’s mission. The AI scores it against the company profile and gives a reason.
p: Engineering Effort
p: How much work engineering estimates, graded from similar shipped work. It sets how far right the dot sits.
p: Customers
p: Unique customers asking for this. With prospects, they set the size of the dot.
p: Prospects
p: Unique accounts, not yet customers, asking for this. They count a little extra, because a request can decide a deal.
p: Severity
p: How much it hurts, from each request’s High, Medium or Low priority tag, averaged.
p: Recency
p: How much of it was asked for in the last 90 days. Older requests count less.
p: Company Profile
p: Atrium’s mission, primary customer, three pillars and what isn’t its focus. Leadership writes it. Mission fit is scored against it.
p: Synthetic Data
p: Stand-in records for a fictional company, Atrium. Same fields and themes as the original, which is under NDA.

Speaker notes:
Exhibit I. A glossary, here if a term needs pinning down. Don’t read it out.

The meter definitions are short versions of the info tips in the tool.

If asked how impact is weighted: 55% mission fit and 45% demand. Demand is accounts asking, a prospect weight, severity and recency.

Company profile: Atrium’s lives in one file, written first, before any data. The pillars are a record you can defend, governed by default, and decisions that turn into owned work.

Synthetic data: one Claude prompt rewrote the original feedback as Atrium’s. Same fields and themes, new names, nothing proprietary.
