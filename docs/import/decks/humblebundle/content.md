# Humble Bundle Case Study

Source deck: https://claude.ai/artifact/VajmsvtjpSeL49JmSwB1TG


## Section: Opening: one system, four wins


### Slide 1: cover

[image f8f2ff7407cfd6f57dc992a48a0718f3] alt: Humble Bundle logo over a wall of game cover art
p: CASE STUDY · HUMBLE BUNDLE · IGN ACQUISITION
h1: Systems Approach, Four Wins.
p: How a new promtions engine, reusable components and multi content homepage improved operations, grew revenue, raised more money for charity, and transformed a design team.
p: Bernardo Garcia · First Director of Design, Humble Bundle

Speaker notes:
- This is a project I'm really proud of, because it improved 4 things that were interdependent of each other. 

- Humble Bundle had a unique business model where they packaged digital good such as books, games and software and used a pay what you want model for sales while each bundle supported a charity.

- The main pieces were a template-driven promotions engine to enable marketing, a new homepage featuring a reusable featured bundle component to free the design team and redesign monthly subscriptions page to launch a new vertical. 

- Together they improved operations, grew revenue, raised more money for charity, and transformed the design team.

### Slide 2: productmap

p: DISCOVERY
h2: Mapping The Entire Product.
li: 49 screens, 4 journeys
li: 3 separate checkouts
li: Inconsistent navigation
p: Shared nav + account menu
[image e0b2449cc1846c6f175fa99d8bb38d8c] alt: Account dropdown listing Library, Purchases, Keys, Coupons, Wish List, Wallet, Settings, Partner Dashboard and Logout
p: DISCOVER
p: DECIDE
p: PAY
p: KEEP
p: Bundles
p: Monthly
p: Store
p: Account
[image 98b4768b50312181100c27a1ca857d7a] alt: Bundle tier picker
[image 281c70414c1a3181b2ef652c8df975b7] alt: Pay what you want sliders
[image 658ff6fb09b85e53291cb9bfc2ec2bf9] alt: Stripe card modal
[image 74776f330995ec57297a187e11fe69be] alt: Bundle thank you page with keys and coupons
[image 7a438cb2b48ef302ee503a200ab8ebcb] alt: Humble Monthly landing hero
[image c90e526b6a7f89f6356a76464659c14c] alt: Monthly plan picker
[image 1e3d524a8dc5d419f70d41df0698f2f6] alt: Monthly two step payment
[image 6cb0fd26cc1ba409f2db6c03860cc55f] alt: Monthly gift claim page
[image 08b2e9346725c039894f5eb587107830] alt: Humble Store storefront
[image 10f4de1d1401f0f785b410de91bfdd36] alt: Store product page
[image d69f894752e3fa9bfc17be2e7d9dd836] alt: Store cart overlay checkout
[image 4bdcddce93a307b24cf493888f1fc974] alt: Store success receipt
[image ad79022e96ff11d94a64dd64b9bf0243] alt: Humble Library
[image 9a054d193e8567a0884a793d4f86bed4] alt: Keys page with gift links
[image 24dec345c3c7f8ce22d23f33e39240c7] alt: Login required wall on a receipt link
[image 3ced44ac6b1744590d6dc01884458525] alt: Humble Support help center
p: Tier picker
p: PWYW sliders
p: Stripe modal
p: Thank you
p: Landing
p: Plan picker
p: Two step page
p: Gift claim
p: Storefront
p: Product page
p: Cart overlay
p: Receipt
p: Library
p: Keys
p: Login wall
p: Support

Speaker notes:
- Before designing anything I mapped the whole product. 

- I screenshotted all screens and traced them as the four journeys people actually take. 

- In this case study we'll focus on the Bundles and Monthly paths which were the biggest revenue drivers for the company

## Section: The problem: manual promotions and a page that hurt discovery


### Slide 3: before

[image 8d1637802dc5080fe8b70171abd027a8] alt: The previous bundle page, annotated to show tab navigation, a cross promotion banner, and a single product layout
[image c6dc752456cede730e0938c581db4114] alt: The old top navigation, annotated to point out that the Book Bundles tab and the second bundle sub tab were easy to miss
p: DISCOVERY
h2: Three Design Problems on One Page.
li: Design was a blocker for marketing and operations
li: Products fought for user attention
li: The navigation needed to be standardized

Speaker notes:
- The old page could only really feature one bundle at a time, and meant a designer hand-building marketing promotions as well asbundle assets. 

 - User research showed the page hurt discovery: promotions fought products for attention, and the navigation lacked consistency. 

- Each business vertical needed its own clear place to live, so the navigation had to be simplified.

### Slide 4: bundlesnav

p: DISCOVERY
h2: Every Active Bundle, One Click Away.
[image 6217449343ab67437ef76f545235bb32] alt: The redesigned nav with the 5 Bundles dropdown open, showing tiles for the Yogscast Jingle Jam, Riverdale and Archie comics, Codemasters Racing, Stellar Sci-Fi and Fantasy, and Java by O'Reilly bundles
li: A new Bundles menu in the global nav
li: Every live bundle at a glance
li: Reachable from any page

Speaker notes:
- In the old nav, bundles hid behind category tabs and sub tabs, so people missed whole verticals like books. - The redesigned nav added a Bundles menu, and its label shows how many bundles are live right now. - Open it and you see every active bundle as a tile, across games, comics, and books, with its time left. - It lives in the global nav, so wherever you are in the product, every live bundle is one click away. - That made it easier to run several bundles at once without any of them getting buried.

## Section: The approach: four outcomes from one body of work


### Slide 5: three

p: THE APPROACH
h2: With A Systems-First Approach, Each Improvement Fed Downstream Into The Next.
p: 01
h3: Operations.
p: Self-serve tools that freed up marketing.
p: 02
h3: Revenue.
p: Shoppers found more and spent more.
p: 03
h3: Charity.
p: Growth flowed straight to good causes.
p: 04
h3: Team.
p: A design function that leveled up.

Speaker notes:
- Each improvement fed the next: self-serve tools freed marketing to run more promotions, better discovery lifted what people spent, and a share of every sale went to charity. 

- Underneath it all, automating the production grind gave the design team room to grow.

## Section: Win 1, operations: the template-driven promotions engine


### Slide 6: ops

p: WIN 1 · OPERATIONS
h2: Content Driven Promotional Templates.
li: Content picks the template
li: From slim alert bar to full hero
li: Unblocked marketing promotions
[image 6258cc9f1f75d6d2af5459eca9b4fc1a] alt: Banner map on the column grid showing all four templates: a green alert bar, a small text banner, a medium banner with a Subscribe Now button, and a large DiRT 4 banner with logo, headline, copy, and button

Speaker notes:
- I replaced one-off banners with a reusable, CMS-managed component. 

- The key move was letting the content pick the template. 

- Add a logo and a button and you get a bigger format. Keep it to one line and you get the alert bar.  

- Marketing could run concurrent promotions and experiments without waiting on design or developers, which freed the team for strategic work.

### Slide 7: playground

[image 885816eb9a88bc5497f2fe17316f909b] alt: Template engine editor with banner text, a DiRT Rally logo with scale slider, and headline and button modules switched on
[image 50761b3cee2bf637fe44c81f0e8ae5a6] alt: Live preview of a large DiRT Rally promotion banner sitting at the top of a placeholder store page
p: WIN 1 · OPERATIONS
h2: How the Template Engine Worked.
li: Marketers own copy, color, and imagery
li: Templates protect hierarchy
li: Live preview, one-click embed
p: Try Template Engine →
p: Try Template Engine →
p: banner-template-engine.bellwetherdesigns.io

Speaker notes:
- This is a working recreation of the promotions tool

- Content drove the template with guardrails so the design never broke

- The goal was freedom for both marketing and design teams

## Section: Win 2, revenue: homepage, stamps, storytelling and the numbers


### Slide 8: gridmap

p: WIN 1 · OPERATIONS
h2: Mapping The Multi Grid Homepage.
li: One 12 column grid underneath it all
li: Featured Bundle component at the very top
li: Tiles at full, half, third, and quarter width
p: Try Bundle Engine →
p: Try Bundle Engine →
p: featured-bundle-engine.bellwetherdesigns.io
[image 362ec6ed5f7f465e20d08a115bea924f] alt: Grid spec for the new homepage showing a full width Adult Swim bundle tile, half width Oceans Day tiles with a hover state, and third width tiles over pink 12 column guides
[image bccc5c3dfd3fb86009c45a60a07cedd7] alt: Hero width bundle at the top of the homepage: the Sekai Project bundle with pitch, pricing, Get The Bundle button, and countdown timer

Speaker notes:
- Before designing the homepage itself, we mapped every tile size to one 12 column grid. - A featured bundle could run full width, then drop to half, third, or quarter width as it shared the page with other bundles. - Each tile kept the same parts at every size: art, bundle name, price, count, and time left. - The hover state swaps the art for the pitch and a Get The Bundle button, so the grid stays visual until someone shows interest. - This map is what let marketing put several bundles and store products on one page without a custom layout each time.

### Slide 9: stamps

p: WIN 2 · PRODUCT DISCOVERY
h2: Stamps For Every Kind Of Bundle.
[image b9c661430b1b951db0e87311b964d6a2] alt: Twelve circular bundle stamps for games, books, audio, comics, mobile, software, mixed, Trove, Originals, and Monthly
li: Twelve custom stamps
li: Games, books, comics, software
li: Made product tiles clear to identify

Speaker notes:
- Twelve custom stamps tell games, books, software, comics, and Humble originals apart at a glance.

### Slide 10: home

p: WIN 2 · PRODUCT DISCOVERY
h2: Humble Home, A New Mixed Content Grid Homepage.
li: Featured Bundle at the top
li: A grid that displays products and promotions
li: Increased product discovery
p: Watch The Video →
p: Watch The Video →
p: vimeo.com/246620643
[image ba8641441c40ea2b9d90fe957769e967] alt: Humble Home homepage showing a featured bundle, a grid of concurrent bundles, a sale banner, and store products

Speaker notes:
- Before this, the site really only had room for one featured bundle. 

- We recommended a homepage that could sell several bundles and store products at the same time.

### Slide 11: monthlypage

p: WIN 2 · PRODUCT DISCOVERY
h2: Telling The Humble Monthly Story.
li: A custom character as guide
li: Scenes unfold as you scroll
p: Character by Sara Gross, who co-developed the narrative.
p: Watch The Video →
p: Watch The Video →
p: vimeo.com/246636693
[image 32d9f4c92d7009c436ae73da0cbbe5a1] alt: Redesigned Humble Monthly page: an illustrated hero pulling a glowing sword from a stone beside the headline Instantly Unlock A Great Game

Speaker notes:
- To explain the subscription, we put a custom character into lightly animated scenes that unfold as you scroll. 

- The character was created by Sara Gross, who co-developed the narrative with me.  

- Offer to play the video if there's time.

### Slide 12: monthly

p: WIN 2 · PRODUCT DISCOVERY
h2: Storytelling with Animation.
li: Layered art, simple CSS motion
li: Staggered timing adds depth
li: Smooth on any browser or device
[image 7d7cd0c2ba8e4a5b2f9c6e3a97f6d21e] alt: Scene construction diagram showing background, detail, content, and foreground layers of an animated Humble Monthly scene

Speaker notes:
- Deliberately simple: each scene is a stack of illustrated layers: background, detail, content and foreground. 

- The magic was in the timing. Staggering when each layer moves gave every scene depth and personality.

## Section: Win 3, charity: more money for good causes


### Slide 13: charity

p: WIN 3 · CHARITY CONTRIBUTIONS
h2: Every Bundle Gave Something Back.
li: Each Bundle featured a charity
li: A live counter showed the running total
[image a99ba69d21ae681ddb54dde16af00ece] alt: Illustrated banner showing the running total of charitable contributions

Speaker notes:
- This is the part that made the work feel bigger than a redesign. 

- A share of every bundle went to the charities chosen for it, and the site kept a running total of the money raised. 

- As the new system lifted sales, contributions grew too.  

- The counter blends a live number with an SVG illustration, so it always shows the latest amount raised to date.

### Slide 14: numbers

h1: +9.3%
p: Average order value.
h1: +17.3%
p: Engagement with featured bundles.
h1: +22.9%
p: Charitable contributions, year over year.
p: THE RESULTS
h2: What Changed In The Numbers.

Speaker notes:
- Average order value up 9.3% speaks to the business. 

- Featured bundle engagement up 17.3% speaks to the product. 

- Charitable contributions up 22.9% year over year speaks to the mission. 

- All three were driven by the new homepage, navigation, and promotion engine.

## Section: The team: production artists to product designers


### Slide 15: team

p: FUNCTIONAL TRANSITION
h2: A Team That Evolved With The Product.
p: 4
p: As the first Director of Design, I coached four production artists into product designers.
li: Systems took repetitive production off their plates
li: Designers took on real product problems
li: Changed the design function at the company

Speaker notes:
- As the first Director of Design, I coached four production artists into product designers. 

- The promotions system and component based homepage took the repetitive production off the design team. 

- That made room for them to own real product problems, and it changed how design functioned for the company.

 - The tools and the team were connected. Automating the grind created the space to grow people, and growing people made the next round of product work possible.

## Section: Close: acquisition and what lasted


### Slide 16: close

[image 081477028b3c3254716456de16432a99] alt: The Humble Bundle office with the script logo on the wall, open desks, and character art
p: THE OUTCOME
h2: An IGN Acquisition.
p: IGN acquired Humble Bundle during my tenure. I'm proud that the systems and the team built were part of that story.
p: 01
p: Strategic internal tools.
p: 02
p: Increased overall revenue.
p: 03
p: More money raised for charities.
p: 04
p: A team that evolved with the product.
p: Bernardo Garcia · www.bellwetherdesigns.io · hello@bellwetherdesigns.io

Speaker notes:
- IGN acquired Humble Bundle during my tenure. 

- I'm proud that the systems and the team we built were part of that story. 

- Recap the four takeaways: strategic internal tools, more revenue, more money raised for charities, and a team that evolved with the product. 

- Leave the contact line up. If there's time for questions, the promotions engine and the team growth are usually the two people want to dig into.
