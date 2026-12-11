# Cicero Case Study

Source deck: https://claude.ai/artifact/KqZDzgWD9ktgGDZJPFNsmp


## Section: Opening: AI that mitigates risk in contracts


### Slide 1: cover

[image 088281a7eac59c9e2f8aa6f0beed1c0b] alt: A lawyer at a desk buried in contracts and sticky notes, with the Cicero logo centered
p: CASE STUDY · CICERO SMART CONTRACTS · 2025
h1: AI Assisted Contract Review.
p: Contract reviews are slow and manual so we designed an AI plugin for Microsoft Word that helps lawyers analyze contracts, flag risky language, and suggest edits for attorney review.
p: Bernardo Garcia · Principal Designer, Cicero Technologies

Speaker notes:
- Cicero is an AI plugin that lives inside Microsoft Word. - It reads a contract, flags risky language by category, and drafts new language for the attorney to approve. - The big idea: put the AI where lawyers already work, and keep the lawyer in control of every change.

## Section: The approach: four principles behind the plugin


### Slide 2: approach

[image 24163463685a71e372cadf12388752a8] alt: Cicero logo watermark
p: THE APPROACH
h2: Bring The AI To The Lawyer, 
Then Let The Lawyer Decide.
p: 01
h3: In Word.
p: Meet lawyers where the drafting already happens.
p: 02
h3: Playbooks.
p: Ground the model in domain specific legal playbooks.
p: 03
h3: Risk.
p: Sort what the AI finds into clear risk categories.
p: 04
h3: Review.
p: Every suggested edit waits for an attorney's okay.

Speaker notes:
- Four principles shaped the product. - Live inside Word, ground the AI in real playbooks, make risk easy to scan, and never change a contract without the attorney approving it. - The rest of the deck walks through the flow in that order.

## Section: The product: from workspace to generated redlines


### Slide 3: playbook

[image 24163463685a71e372cadf12388752a8] alt: Cicero logo watermark
p: PLAYBOOKS
h2: Playbooks Direct The AI.
li: Models trained on legal playbooks
li: Pick a playbook per contract
li: Get summaries, categorized risks and insights
[image a744dffd07e5f045a2bb4ba2f14ccbef] alt: Playbook selection step while creating a new contract in Cicero

Speaker notes:
- The LLM was trained on domain specific playbooks, the same guides firms use to decide what's acceptable in a deal. - Picking the playbook up front tells the AI which standard to measure the contract against.

### Slide 4: risks

[image 24163463685a71e372cadf12388752a8] alt: Cicero logo watermark
p: ASSSESING RISK
h2: Risk, Sorted By Category.
li: AI assesses the full contract
li: Risks grouped and rated
li: Severity readable at a glance
[image 2a1c47edc2a66ce49e195c241cfd6434] alt: Assessed risks list grouping the contract's issues into rated categories

Speaker notes:
- With a playbook and summary type picked, Cicero returns its risk analysis grouped by category. - Each category carries a severity, so a lawyer knows where to look first instead of reading top to bottom.

### Slide 5: flagged

[image 24163463685a71e372cadf12388752a8] alt: Cicero logo watermark
p: FLAGGED LANGUAGE
h2: Drill Into The Clauses That Matter.
li: Flagged language in context
li: Suggested edits per clause
li: Add context to sharpen results
[image 959cbffe890527ac07d591fb8c746a43] alt: A risk category opened to show flagged clauses, with user context added to the analysis

Speaker notes:
- Opening a category shows the exact language Cicero flagged, highlighted in the document. - Each flag comes with a suggested edit, and the lawyer can add their own context so the AI understands the deal better.

### Slide 6: redlines

[image 24163463685a71e372cadf12388752a8] alt: Cicero logo watermark
p: REVIEW REDLINES
h2: Accept A Fix, Get A Redline.
li: AI drafts new language
li: Accepting redlines the contract
li: Attorneys keep the final say
p: Watch The Prototype →
p: Watch The Prototype →
p: vimeo.com/1103943646
[image 1824a90fe205e7e1578cf0633934efd4] alt: Generated redlines in the Cicero panel, with an accepted change tracked in the Word document

Speaker notes:
- This is the payoff moment. - Cicero writes replacement language, and when the lawyer accepts it, the change lands in the doc as a tracked redline. - Nothing changes without the attorney clicking accept. - If there's time, click through to the prototype video to show the full flow live.

## Section: Close: outcome and contact


### Slide 7: close

[image 24163463685a71e372cadf12388752a8] alt: Cicero logo watermark
p: THE OUTCOME
h2: AI That Lawyers Can Trust.
p: Cicero put risk analysis inside the tool lawyers already use, and kept every final call with the attorney.
p: 01
p: Built into Word.
p: 02
p: Risk made visible.
p: 03
p: Attorneys in control.
p: Bernardo Garcia · www.bellwetherdesigns.io · hello@bellwetherdesigns.io

Speaker notes:
- Recap the three takeaways: it lives in Word, it makes risk easy to see, and the attorney always makes the call. - Leave the contact line up for questions. The playbook training and the redline flow are usually what people want to dig into.
