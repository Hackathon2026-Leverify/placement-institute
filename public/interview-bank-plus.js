/* gradnudge interview bank, part 2: more motivation, behavioural, pressure ("curveball"), closing and
   role-specific questions in the style leading global employers use. Adds to window.GN_IV from
   interview-bank.js. Same shape: q, comp, why, expect, s: [pattern, praise, advice], optional bad, model. */
(() => {
  const B = window.GN_IV; if (!B) return;
  const R = (src) => new RegExp(src, 'i');
  const S = (type) => (q, comp, why, expect, s, model, bad) => ({ type, q, comp, why, expect, s, model, ...(bad ? { bad } : {}) });
  const story = S('story'), tech = S('technical'), mot = S('motivation'), press = S('pressure');

  B.motivation.push(
    mot('Where do you see yourself in five years, and how does this role get you there?', 'Ambition and fit',
      'Recruiters check that your ambition is realistic, linked to this path, and that you will stay long enough to add value.',
      ['A realistic goal in the same field, not a different career', 'The skills you will build in this role on the way', 'Commitment to growing with this company'],
      [[R('\\b(years?|by then|in five|future|goal|aim)'), 'You gave a clear direction.', 'Give a clear, realistic direction for five years from now.'],
       [R('\\b(skill|learn|master|build|experience|responsib|lead)'), 'You named the skills you will build.', 'Name the skills this role will build on the way.'],
       [R('\\b(here|this (role|company|team)|with you|grow with|internal|promotion)'), 'You tied your growth to this company.', 'Tie your growth to this company, not just to your own plan.']],
      'In five years I want to be a trusted specialist who leads small projects in {role} work, and ideally mentors newer team members. This role is the right first step because it gives me exposure to real clients and data from day one, plus structured training. In the first two years I want to master the core of the job and earn a professional qualification; by year three, own a process or account end to end; by year five, lead a small team or project. I would much rather grow inside one strong company than move every year, because deep knowledge of a business is what makes people valuable.'),
    mot('What do you know about our company, and what would you improve if you joined?', 'Research and commercial curiosity',
      'Top employers expect candidates to have researched them and to think like an owner, respectfully.',
      ['Specific facts: products, customers, competitors, recent news', 'One thoughtful, realistic improvement idea', 'Humble framing: an idea to test, not a criticism'],
      [[R('\\b(product|customer|market|competitor|launch|news|report|website|app|brand|branch|clients?)'), 'You showed real research.', 'Show real research: products, customers, competitors or recent news.'],
       [R('\\b(improve|suggest|idea|could|opportunity|test|try)'), 'You offered an improvement idea.', 'Offer one concrete improvement idea.'],
       [R('\\b(i noticed|i saw|i read|i used|i tried|when i|as a customer)'), 'You based it on your own observation.', 'Base it on something you saw or experienced yourself, for example as a customer.']],
      'I know you are one of the fastest-growing companies in your sector in Pakistan, serving both retail customers and businesses, and that you recently expanded online ordering. I used your app last month as a customer: ordering was quick, but tracking the delivery meant calling the helpline. One idea I would love to explore, if it is not already planned, is proactive delivery updates by SMS or WhatsApp, because it would cut helpline calls and raise ratings. I would first look at how many calls are about tracking, then suggest a small pilot. I am sure the team has thought about this, so I would start by understanding the constraints.')
  );

  B.behaviour.push(
    story('Tell me about a time you worked with someone difficult. How did you handle it?', 'Collaboration',
      'Teams at top companies are diverse and busy; they want people who stay professional, empathetic and focused on results.',
      ['A specific person and behaviour, described fairly', 'How you tried to understand them and changed your approach', 'The outcome for the work and the relationship'],
      [[R('\\b(understand|their (side|reason|pressure|view)|asked (him|her|them)|listened|why (he|she|they))'), 'You tried to understand the other person.', 'Show you tried to understand why the person behaved that way.'],
       [R('\\b(i (changed|adjusted|agreed|set up|suggested|proposed|met|spoke))'), 'You changed your own approach.', 'Show what YOU changed in your approach, not only what they did wrong.'],
       [R('\\b(result|finished|delivered|on time|better|since then|relationship|grade|worked well)'), 'You gave the outcome.', 'Give the outcome for the work and the relationship.']],
      'In a semester project, one teammate rarely replied in our group chat and then criticised the work the night before deadlines, which frustrated everyone. Instead of complaining, I asked him for a quick call and learned he worked evenings in his family business and felt left out of decisions made at night. I suggested we fix two 20-minute check-ins at lunchtime and gave him ownership of the financial analysis, which was his strength. He delivered his part early, our final grade was an A, and we later chose to work together again. I learned that difficult behaviour often has a reason, and a small change in process can fix it.',
      [R('\\b(lazy|useless|stupid|annoying|his fault|her fault|their fault)'), 'Avoid labelling the person; describe behaviour and focus on what you did.']),
    story('Tell me about a time you set yourself a goal and achieved it.', 'Drive and self-motivation',
      'Employers look for people who set ambitious goals, plan, persist through setbacks and measure progress.',
      ['A stretching goal you chose yourself, with a number or deadline', 'Your plan and how you tracked progress', 'A setback you overcame and the final result'],
      [[R('\\b(goal|target|aim|wanted to|decided to)'), 'You stated a clear goal.', 'State the goal clearly, with a number or deadline.'],
       [R('\\b(plan|schedule|every (day|week)|tracked|routine|step)'), 'You explained your plan and tracking.', 'Explain your plan and how you tracked progress.'],
       [R('\\b(setback|difficult|failed|struggled|but|however|despite|stuck)'), 'You showed persistence through a setback.', 'Mention a setback and how you kept going.']],
      'In my third year I set a goal to score 7 bands in IELTS within four months, up from a mock score of 5.5, because I wanted to apply for international graduate programmes. I made a weekly plan: one full practice test every Saturday, 30 minutes of writing feedback each evening, and speaking practice with a friend twice a week. I tracked each band score in a sheet. Halfway through my writing score was stuck at 6, so I asked a teacher to mark three essays and found I was not answering the exact question. I changed my structure, and in the real test I scored 7.5 overall.'),
    story('Describe a time you used data to change a decision.', 'Analytical thinking',
      'Data-driven decisions are central at top companies; they test whether you can gather, analyse and persuade with numbers.',
      ['The original decision or assumption', 'What data you gathered and how you analysed it', 'How the decision changed and the measurable impact'],
      [[R('\\b(assum|planned|originally|everyone thought|decision)'), 'You set up the original decision.', 'Explain what was originally assumed or decided.'],
       [R('\\b(data|survey|excel|sheet|analy|numbers|records|compared)'), 'You explained your analysis.', 'Explain what data you collected and how you analysed it.'],
       [R('\\b(changed|instead|switched|result|increased|reduced|saved)'), 'You showed the change and its impact.', 'Show how the decision changed and the impact.']],
      'Our society planned to hold the annual career fair on a Saturday because organisers assumed students preferred weekends. I was not sure, so I ran a two-question online survey and got 312 responses in three days. I analysed the results in Excel by year and department: 64% preferred a weekday afternoon, mainly because many students travel home on weekends. I presented a one-page summary to the committee, and we moved the fair to a Wednesday. Attendance rose to about 900 students from 550 the year before, and two companies asked to return.'),
    story('Tell me about a time you had to deliver results with very limited resources.', 'Resourcefulness',
      'Fast-growing companies value people who find creative ways to deliver without waiting for perfect conditions.',
      ['The goal and what was missing: budget, people, time or tools', 'Creative actions you took', 'The result and what it cost compared with the usual way'],
      [[R('\\b(no budget|small budget|limited|only (had|\\d)|without|short of|lack|only rs)'), 'You made the constraint clear.', 'Make the constraint clear: what exactly was missing?'],
       [R('\\b(free|borrowed|partnered|sponsor|volunteer|reused|negotiat|asked)'), 'You showed resourceful actions.', 'Show the creative ways you found resources.'],
       [R('\\b(\\d|result|achieved|raised|reached|delivered)'), 'You gave a measurable result.', 'Give a measurable result.']],
      'Our department asked our society to run a coding workshop for 80 school students with a budget of only Rs 10,000 and two weeks to prepare. I listed what we needed: a lab, trainers, laptops and snacks. I negotiated free use of the university lab on a Sunday, recruited eight senior students as volunteer trainers in exchange for certificates signed by the department head, and asked a local bakery to sponsor snacks for a logo on our banner. We spent Rs 7,500, mostly on printing. All 80 students attended and 90% rated it excellent, and the department made it an annual event.')
  );

  B.pressure = [
    press('What is your biggest weakness?', 'Self-awareness',
      'Recruiters want a real development area, proof you are working on it, and that it will not stop you doing this job.',
      ['A genuine weakness, not a disguised strength', 'Specific actions you are taking to improve', 'Evidence of progress'],
      [[R('\\b(weakness|struggle|not (yet|as) (good|confident|strong)|find it (hard|difficult)|working on)'), 'You named a genuine weakness.', 'Name a genuine, specific weakness.'],
       [R('\\b(course|practi[cs]e|feedback|mentor|joined|toastmasters|every week|now i)'), 'You showed how you are improving.', 'Show the concrete steps you are taking to improve.'],
       [R('\\b(improved|better|progress|now|since then|score|last month)'), 'You gave evidence of progress.', 'Give evidence that you are improving.']],
      'My biggest weakness has been public speaking to large groups. In small meetings I am confident, but in front of more than 30 people I used to speak too fast and rely on notes. Last year I decided to fix it: I joined our university debating society, volunteered to present our team project to the whole class, and recorded myself to check my pace. My presentation feedback score went from 6 to 8.5 out of 10, and last month I spoke to 120 first-year students at orientation without notes. I still prepare carefully, but it no longer holds me back.',
      [R('\\b(perfectionist|work too hard|care too much|too honest)'), 'Recruiters hear "perfectionist" constantly; choose a real weakness with a plan.']),
    press('You receive two job offers: ours and one paying 20% more. What would you do?', 'Judgement and motivation',
      'This tests your priorities, honesty and how you make decisions, not your negotiation tactics.',
      ['Honest acknowledgement that pay matters', 'The factors you would weigh: learning, people, growth, fit', 'A mature, respectful way to decide and communicate'],
      [[R('\\b(salary|pay|money|matters|important)'), 'You were honest that pay matters.', 'Be honest that pay matters, without making it the only factor.'],
       [R('\\b(learn|training|growth|career|mentor|culture|team|long.term)'), 'You weighed long-term factors.', 'Weigh long-term factors: learning, growth, people and culture.'],
       [R('\\b(discuss|talk to|honest|transparent|ask|respect)'), 'You would communicate openly.', 'Say you would discuss it openly and respectfully.']],
      'Pay matters, and I would not pretend otherwise, but early in a career I think learning and growth matter more over five years than a 20% difference in the first salary. I would compare the two roles on the training I would get, the quality of the managers, the responsibility I would have in year one and how people progress. If your role offered clearly better learning, I would choose it. If the decision were close, I would tell you honestly about the other offer and ask whether there is any flexibility, rather than playing one against the other.'),
    press('Sell me this product: a simple ballpoint pen.', 'Persuasion and customer focus',
      'A classic sales test: top candidates ask questions first and sell to a need, not features.',
      ['Ask questions to discover the customer\'s need', 'Link the product to that need and its value', 'Close: ask for the decision'],
      [[R('\\?|\\b(ask|when did you|how often|do you|what do you)'), 'You started by discovering the need.', 'Start with a question to discover the customer\'s need, before describing the pen.'],
       [R('\\b(sign|contract|meeting|note|exam|impress|reliable|never run out)'), 'You linked the pen to a real need.', 'Link the pen to a real need, such as signing an important contract.'],
       [R('\\b(buy|order|take (it|one|two)|deal|price|today|how many|shall i|give you)'), 'You closed the sale.', 'Close: ask the customer to buy.']],
      'Before I tell you about the pen, may I ask: when did you last sign something important? A contract, a cheque, a form for your bank? And did you have a pen that worked at that moment? Most people sign something important every week, and it is surprisingly embarrassing to borrow a pen, or to have one that skips in front of a client. This pen writes smoothly the first time, every time, it is light enough to carry in your shirt pocket, and at Rs 50 it costs less than a cup of tea. Shall I give you three, one for your desk, your bag and your car?'),
    press('Your manager gives you an urgent task at 5 pm that will take three hours, and you have a family commitment tonight. What do you do?', 'Professional judgement',
      'They test commitment, communication and problem solving, not whether you will sacrifice everything.',
      ['Clarify urgency and what is really needed by when', 'Propose options: partial delivery, early morning, help from a colleague', 'Communicate honestly and follow through'],
      [[R('\\b(clarify|ask|understand|deadline|when (is|does)|how urgent)'), 'You clarified the real urgency.', 'First clarify what is needed and by when.'],
       [R('\\b(option|propose|suggest|early|tomorrow|part|first half|colleague|remote)'), 'You proposed sensible options.', 'Propose options, such as finishing the critical part tonight or early tomorrow.'],
       [R('\\b(honest|explain|tell|inform|commit|deliver|follow)'), 'You communicated honestly and committed.', 'Communicate honestly and commit to a clear delivery time.']],
      'I would first ask my manager what the task is for and exactly when it is needed, because "urgent" can mean tonight or 9 am tomorrow. If it is needed for a morning meeting, I would explain my commitment honestly and propose a plan: I stay one hour now to complete the most critical part, then finish the rest from 6 am and send it by 8:30. If it truly must be done tonight, I would ask whether a colleague can take part of it, or adjust my family plans, because occasionally that is part of the job. Either way, I would confirm the plan in writing and deliver exactly what I promised.')
  ];

  B.closing = [
    mot('Do you have any questions for us?', 'Curiosity and preparation',
      'Strong candidates ask thoughtful questions about the role, success and the team; "no questions" signals low interest.',
      ['Two or three thoughtful questions, not about salary or leave first', 'Questions about success in the role, training and the team', 'Shows research and genuine interest'],
      [[R('\\?'), 'You asked real questions.', 'Always ask two or three questions.'],
       [R('\\b(success|first (90|three|six)|expect|measure|look like)'), 'You asked how success is measured.', 'Ask what success looks like in the first months.'],
       [R('\\b(team|training|learn|mentor|challenge|culture|grow)'), 'You asked about the team or growth.', 'Ask about the team, training or the biggest challenge.']],
      'Yes, thank you, I have three. First, what would success look like for someone in this role after the first six months? Second, what is the biggest challenge the team is facing this year, and how would this role help with it? And third, how do new graduates usually learn here: is there a structured training programme or mentoring? Finally, is there anything in my background you would like me to clarify before you make a decision?')
  ];

  const add = (k, items) => B.fields[k] && B.fields[k].list.push(...items);
  add('cs', [
    tech('What happens, step by step, when you type a website address into a browser and press Enter?', 'Technical fundamentals', 'A classic test of how well you understand the web stack end to end.',
      ['DNS lookup to find the IP address', 'TCP and TLS connection, then the HTTP request', 'Server response, then the browser parses HTML, loads CSS and JS, and renders'],
      [[R('\\bdns\\b'), 'You covered DNS.', 'Start with DNS: turning the domain name into an IP address.'],
       [R('\\b(tcp|tls|https|ssl|handshake|http request|get request)'), 'You covered the connection and request.', 'Explain the TCP/TLS connection and the HTTP request.'],
       [R('\\b(render|parse|html|dom|css|javascript)'), 'You covered rendering.', 'Finish with how the browser parses and renders the page.']],
      'First, the browser checks its cache, then asks a DNS resolver to translate the domain into an IP address. It opens a TCP connection to that server, and for HTTPS performs a TLS handshake to agree encryption keys and verify the certificate. It then sends an HTTP GET request. The server, often behind a load balancer and a CDN, processes it and returns a response with a status code, headers and HTML. The browser parses the HTML into the DOM, downloads CSS, JavaScript and images, builds the render tree, lays out the page and paints it. JavaScript may then fetch more data through APIs.'),
    tech('Explain the difference between SQL and NoSQL databases, and when you would choose each.', 'Data modelling', 'They want trade-off thinking, not memorised definitions.',
      ['SQL: tables, schemas, joins, transactions', 'NoSQL: flexible documents or key-value, horizontal scaling', 'A clear rule for choosing, with an example'],
      [[R('\\b(table|schema|join|relation|transaction|acid)'), 'You described SQL well.', 'Describe SQL: tables, fixed schema, joins and transactions.'],
       [R('\\b(document|flexible|key.value|mongo|scale|horizontal)'), 'You described NoSQL well.', 'Describe NoSQL: flexible documents, easy horizontal scaling.'],
       [R('\\b(choose|would use|when|for example|depends)'), 'You gave a choice rule.', 'Say when you would choose each, with an example.']],
      'SQL databases such as PostgreSQL store data in tables with a fixed schema, support joins across tables and give strong ACID transactions, which is ideal when data is related and correctness matters, like payments, orders or bookings. NoSQL databases such as MongoDB store flexible documents or key-value pairs, scale horizontally more easily and suit data whose shape changes or very high write volumes, like activity logs or product catalogues with varied attributes. My default is SQL for core business data, because consistency is hard to add later, and NoSQL for specific high-volume or flexible parts.'),
    tech('How would you reverse a string, and what is the time complexity of your approach?', 'Coding and complexity', 'A warm-up coding question: they listen for clear logic, edge cases and Big-O.',
      ['A clear method: two pointers or building a new string', 'Time O(n) and space complexity explained', 'Edge cases: empty string, one character, Unicode'],
      [[R('\\b(loop|two pointers|swap|from the end|reverse|iterate)'), 'You explained a clear method.', 'Explain a clear method, for example two pointers swapping from both ends.'],
       [R('o\\(n\\)|linear'), 'You gave the time complexity.', 'State the complexity: O(n) time.'],
       [R('\\b(empty|edge case|single|unicode|null)'), 'You considered edge cases.', 'Mention edge cases: empty string, one character, special characters.']],
      'I would convert the string into an array of characters and use two pointers, one at the start and one at the end, swapping the characters and moving the pointers towards each other until they meet. That visits each character once, so it is O(n) time, and O(n) extra space because strings are immutable in most languages, or O(1) if the language allows in-place changes. I would check edge cases: an empty string or a single character returns as it is, and for text with emojis or combined characters I would reverse by grapheme rather than by byte, otherwise characters can break.')
  ]);
  add('finance', [
    tech('What is working capital, and why can a profitable company run out of cash?', 'Financial understanding', 'A core concept for every finance and audit role.',
      ['Working capital = current assets minus current liabilities', 'Cash tied up in receivables and inventory', 'An example of profit without cash'],
      [[R('current assets|current liabilities'), 'You defined working capital correctly.', 'Define it: current assets minus current liabilities.'],
       [R('receivable|inventory|stock|credit|collect'), 'You explained where cash gets stuck.', 'Explain how cash gets stuck in receivables and inventory.'],
       [R('for example|example|imagine|if a company'), 'You gave an example.', 'Give a simple example.']],
      'Working capital is current assets minus current liabilities, and it shows whether a company can cover its short-term obligations. Profit is recorded when a sale is made, but cash arrives only when the customer pays. If a company sells on 90-day credit while paying suppliers in 30 days, and holds a lot of inventory, it can be profitable on paper while its cash drains away. For example, a fast-growing distributor doubling sales may need to fund double the stock and receivables before it collects anything. That is why I would track cash conversion: days of receivables, inventory and payables.'),
    tech('How would you value a company? Name two methods and their limitations.', 'Valuation', 'Banks, investment and Big Four firms test basic valuation logic for graduate roles.',
      ['Discounted cash flow: future cash flows discounted at the cost of capital', 'Comparables: multiples like P/E or EV/EBITDA of similar companies', 'Limitations of each'],
      [[R('dcf|discounted cash flow|present value'), 'You explained DCF.', 'Explain discounted cash flow.'],
       [R('compar|multiple|p/e|ev/ebitda|peer'), 'You explained comparables.', 'Explain valuation by comparables and multiples.'],
       [R('limitation|assumption|sensitive|depends|weakness|difficult'), 'You covered limitations.', 'Mention the limitations of each method.']],
      'Two common methods are discounted cash flow and comparables. A DCF forecasts the company\'s free cash flows, usually for five to ten years, plus a terminal value, and discounts them at the weighted average cost of capital to today\'s value. Its limitation is sensitivity: small changes in growth or discount rate move the value a lot. Comparables value the company using multiples, such as EV to EBITDA or P/E, of similar listed companies or recent deals. It is quick and market-based, but finding truly similar companies is hard, especially in Pakistan, and it imports any market mispricing. I would use both and explain why they differ.'),
    tech('Explain the difference between an accrual and a provision, with an example of each.', 'Accounting standards', 'Audit and accounting interviews check precise understanding of IFRS concepts.',
      ['Accrual: expense incurred, amount and timing known, not yet invoiced', 'Provision: liability of uncertain timing or amount, under IAS 37', 'One example of each'],
      [[R('accru'), 'You explained accruals.', 'Explain an accrual: an expense incurred but not yet invoiced or paid.'],
       [R('provision|uncertain|ias 37|probable|estimate'), 'You explained provisions.', 'Explain a provision: a liability of uncertain timing or amount.'],
       [R('for example|e\\.g\\.|such as|like'), 'You gave examples.', 'Give one example of each.']],
      'An accrual records an expense that has been incurred but not yet invoiced or paid, where the amount is fairly certain: for example, December electricity used but billed in January. A provision, under IAS 37, is a liability of uncertain timing or amount, recognised when there is a present obligation from a past event, an outflow is probable and it can be reliably estimated: for example, a warranty provision for products sold, or a legal claim the company will probably lose. The key difference is the level of uncertainty, which is why provisions need more judgement and disclosure.')
  ]);
  add('business', [
    tech('How would you estimate the number of smartphones sold in Pakistan each year?', 'Market sizing', 'A consulting-style estimation: structure and sensible assumptions matter more than the exact number.',
      ['A clear structure: population, users, replacement cycle', 'Stated, sensible assumptions', 'A final estimate and a sanity check'],
      [[R('population|million|people'), 'You started from population.', 'Start from the population and narrow it down.'],
       [R('assum|replace|every \\d|cycle|percent|%'), 'You stated assumptions.', 'State your assumptions, such as smartphone ownership and replacement cycle.'],
       [R('sanity|check|compare|roughly|about|so the answer'), 'You gave an answer and checked it.', 'Give a final number and sanity-check it.']],
      'I would structure it as: smartphone users divided by how often they replace their phone. Pakistan has roughly 240 million people. Excluding young children and assuming about 55% of the rest use a smartphone gives roughly 110 million users. If people replace a phone every two and a half years on average, that is about 44 million phones a year, plus first-time buyers, say another 5 million, so around 45 to 50 million. As a sanity check, I would compare this with published import and local assembly figures, and I would refine the replacement cycle by income group.'),
    tech('A competitor launches a product 20% cheaper than ours. How should we respond?', 'Strategic thinking', 'Tests whether you think through options and consequences instead of reflexively cutting prices.',
      ['Understand the threat: which customers, quality, sustainability', 'Options: hold, differentiate, targeted offer, fighter brand', 'A recommendation with the metrics to watch'],
      [[R('understand|analy|which customers|segment|quality|sustain'), 'You analysed the threat first.', 'First analyse which customers are at risk and whether their price is sustainable.'],
       [R('option|differentiat|value|bundle|fighter|loyalty|target'), 'You considered several options.', 'Consider options beyond a price cut: differentiation, targeted offers, a value brand.'],
       [R('recommend|i would|metric|track|monitor|share'), 'You made a recommendation.', 'Make a clear recommendation and say what you would monitor.']],
      'I would not cut prices immediately, because a price war hurts margins for everyone. First I would understand the threat: which customer segments are switching, whether the product is truly comparable, and whether the competitor can sustain that price. Then I would weigh options: emphasise our quality and service to loyal customers, offer a targeted promotion only in the most price-sensitive channels, or launch a lower-cost variant so we do not discount the main brand. I would recommend a targeted response, then track market share, churn and margin weekly for two months before deciding on anything broader.'),
    tech('How would you plan the launch of a new product with a limited budget?', 'Go-to-market planning', 'Marketing and management trainee interviews test whether you can turn goals into a focused plan.',
      ['Target customer and core message', 'Focused channels and a budget split', 'Launch metrics and a test-and-learn approach'],
      [[R('target|customer|segment|persona|audience'), 'You defined the target customer.', 'Define the target customer and what they need.'],
       [R('channel|social|influencer|retail|sampling|digital|budget'), 'You chose focused channels with a budget.', 'Choose a few focused channels and split the budget.'],
       [R('measure|kpi|track|test|pilot|learn'), 'You planned measurement and testing.', 'Plan how you will measure results and adjust.']],
      'I would start by defining exactly who the product is for and the one message that matters to them. With a limited budget I would focus on two or three channels where that customer already is rather than spreading thin: for a youth snack, short videos with mid-size creators and sampling at universities. I would split the budget roughly 60% on the main channel, 30% on the second and 10% held back for whatever works best. Before the national launch I would pilot in one city for four weeks, track trial, repeat purchase and cost per customer, and scale only what performs.')
  ]);
  add('engineering', [
    tech('How do you make sure work on site matches the design and the required quality?', 'Quality assurance', 'Engineering employers test practical QA/QC knowledge and discipline.',
      ['Check approved drawings, specifications and method statements before work', 'Inspections and tests at hold points, with records', 'Handling non-conformance: report, correct, prevent'],
      [[R('drawing|specification|method statement|approved'), 'You started from the approved documents.', 'Start from approved drawings, specifications and method statements.'],
       [R('inspect|test|checklist|hold point|itp|record'), 'You covered inspections and records.', 'Mention inspections, tests at hold points and keeping records.'],
       [R('non.?conformance|ncr|defect|correct|root cause|prevent'), 'You covered non-conformance.', 'Explain how you handle defects: report, correct and prevent recurrence.']],
      'Before work starts I would check that the team has the latest approved drawings, specifications and method statement, and that materials have approved test certificates. During the work I would follow an inspection and test plan with hold points, for example checking reinforcement, cover and formwork before any concrete pour, and testing concrete cubes, with every inspection signed and recorded. If something does not conform, I would raise a non-conformance report, agree the correction with the engineer, and find the root cause so it does not repeat. Good records protect the client, the company and the people working on site.'),
    tech('Tell me about a calculation or design decision you made and how you checked it was right.', 'Engineering rigour', 'They want evidence of careful methods, assumptions and independent checks.',
      ['The problem, the method and the key assumptions', 'How you checked: hand calculations, software, codes, peer review', 'What the check found and the final result'],
      [[R('assum|load|factor|code|standard|method'), 'You explained your method and assumptions.', 'Explain your method and the key assumptions.'],
       [R('check|verif|hand calc|software|simulat|review|cross'), 'You described how you checked it.', 'Describe how you checked it independently.'],
       [R('found|error|result|safe|within|passed|changed'), 'You gave the outcome of the check.', 'Say what the check found and the final result.']],
      'In my final-year project I designed the steel frame for a small two-storey workshop. I calculated loads by hand using the building code, assuming office live loads and local wind speeds, and sized the beams and columns. To check, I modelled the frame in analysis software and compared the bending moments: one beam differed by 18%, which led me to find I had missed a point load from a mezzanine. I corrected it, increased the beam size, and my supervisor reviewed the final calculations. The lesson I keep is to use two independent methods for anything safety-critical.'),
    tech('How would you reduce the energy cost of a factory or building?', 'Practical problem solving', 'Energy efficiency questions test structured thinking and commercial awareness.',
      ['Measure first: energy audit and biggest consumers', 'Quick wins and investments with payback', 'Monitoring results'],
      [[R('audit|measure|meter|data|biggest|consum'), 'You started by measuring.', 'Start with an energy audit to find the biggest consumers.'],
       [R('motor|vfd|led|solar|insulation|power factor|compressed air|leak'), 'You proposed concrete measures.', 'Propose concrete measures: LED lighting, VFDs, power factor correction, solar, fixing leaks.'],
       [R('payback|cost|saving|roi|monitor|track'), 'You considered payback and monitoring.', 'Rank options by payback and monitor the savings.']],
      'I would start with an energy audit: meter the main loads to see where energy goes, because in most factories motors, compressed air and cooling dominate. Then I would rank options by payback. Quick wins include fixing compressed-air leaks, switching to LED lighting, correcting power factor to avoid penalties and scheduling heavy loads outside peak tariff hours. Larger investments include variable-frequency drives on pumps and fans and rooftop solar, which in Pakistan often pays back in three to four years. Finally I would track monthly consumption per unit produced to prove the savings.')
  ]);
  add('health', [
    tech('How do you hand over a patient safely at the end of a shift?', 'Clinical communication', 'Handover errors are a major cause of harm; hospitals test structured communication.',
      ['A structured method such as SBAR', 'Key content: diagnosis, current status, medicines, risks, pending tasks', 'Bedside or verbal plus written, with questions'],
      [[R('sbar|structured|situation|background|assessment|recommendation'), 'You used a structured method.', 'Use a structured method such as SBAR.'],
       [R('medic|vital|allerg|risk|pending|due|investigation'), 'You covered the key clinical content.', 'Cover medicines, vital signs, allergies, risks and pending tasks.'],
       [R('bedside|written|question|confirm|chart|document'), 'You confirmed it was understood.', 'Hand over at the bedside or in writing, and invite questions.']],
      'I use SBAR so nothing is missed. Situation: the patient\'s name, age and why they are here. Background: diagnosis, relevant history and allergies. Assessment: current vital signs, any changes during my shift, pain, fluids, and risks such as falls or pressure areas. Recommendation: medicines due, pending investigations and anything to watch for, such as rising temperature. Where possible I hand over at the bedside so the next nurse can see the patient, I make sure the chart matches what I say, and I invite questions before I leave.'),
    tech('How would you explain a new medicine to a worried patient with low health literacy?', 'Patient education', 'Clear, respectful communication improves safety and adherence.',
      ['Simple words, no jargon, check what they already know', 'Key points: what it is for, how and when to take it, side effects', 'Teach-back to confirm understanding'],
      [[R('simple|plain|no jargon|their language|urdu|local language'), 'You used simple language.', 'Use simple words and the patient\'s own language.'],
       [R('how (and when|to take)|dose|times a day|side effect|with food'), 'You covered the key points.', 'Cover what it is for, how and when to take it, and side effects.'],
       [R('teach.?back|repeat|explain back|own words|check'), 'You checked understanding.', 'Use teach-back: ask them to explain it in their own words.']],
      'I would sit down, ask what they already know and what worries them, and speak in simple Urdu or their own language, without medical terms. I would keep to three points: what the medicine is for, how and when to take it, for example one tablet after breakfast and one after dinner, and which side effects are common and which mean they should call us. I would write the times on a simple chart or use pictures. Then I would ask them to tell me in their own words how they will take it, and correct anything gently. I would involve a family member if the patient wishes.'),
    tech('What are the key steps of infection prevention you follow every day?', 'Infection control', 'Universal precautions are non-negotiable in every healthcare employer.',
      ['Hand hygiene at the five moments', 'Correct PPE and safe sharps and waste disposal', 'Cleaning, isolation when needed, and reporting'],
      [[R('hand hygiene|wash|sanitis|sanitiz|five moments'), 'You put hand hygiene first.', 'Start with hand hygiene at the five moments.'],
       [R('ppe|gloves|mask|gown|sharps|waste'), 'You covered PPE and sharps.', 'Cover PPE, sharps and clinical waste.'],
       [R('isolat|clean|disinfect|report|surveillance|aseptic'), 'You covered cleaning, isolation and reporting.', 'Mention cleaning, isolation and reporting infections.']],
      'Hand hygiene comes first: before touching a patient, before a clean or aseptic procedure, after body fluid exposure, after touching a patient and after touching their surroundings. I choose PPE according to the task and remove it in the correct order, dispose of sharps immediately in a sharps box and segregate clinical waste by colour code. I use aseptic technique for procedures such as cannulation and dressings, clean shared equipment between patients, place patients with infectious conditions in isolation according to policy, and report suspected infections or needle-stick injuries straight away.')
  ]);
  add('people', [
    tech('How would you handle a student, client or audience member who keeps disrupting a session?', 'Managing people', 'Teaching, training and client-facing roles test calm, fair handling of difficult behaviour.',
      ['Stay calm and address it early, privately where possible', 'Understand the cause and set clear expectations', 'Follow up and involve others if needed'],
      [[R('calm|privately|after (class|the session)|quietly|respect'), 'You stayed calm and respectful.', 'Stay calm and address it privately where possible.'],
       [R('why|cause|understand|reason|listen|expectation|rule'), 'You looked for the cause and set expectations.', 'Try to understand the cause and set clear expectations.'],
       [R('follow up|parent|manager|coordinator|policy|improved|changed'), 'You followed up.', 'Follow up, and involve others if the behaviour continues.']],
      'I would address it early but calmly, first with non-verbal cues or by moving closer, so the session continues. If it carried on, I would speak to the person privately afterwards rather than in front of others, ask what is going on and listen, because disruption often comes from boredom, confusion or a personal issue. I would agree clear expectations and, where it helps, give them a role, such as leading a group activity. If it continued, I would follow the institution\'s policy and involve a coordinator or parents. In my teaching practice this approach turned the most disruptive student into one of the most engaged.'),
    tech('How do you manage several deadlines for writing, research or lesson planning at the same time?', 'Organisation', 'Knowledge workers must plan, prioritise and keep quality under pressure.',
      ['A planning system: list, deadlines, time blocks', 'Prioritising by impact and urgency', 'Quality checks and communication when something slips'],
      [[R('plan|calendar|list|schedule|block|tool'), 'You described a planning system.', 'Describe your planning system.'],
       [R('priorit|urgent|impact|important|first'), 'You explained how you prioritise.', 'Explain how you prioritise.'],
       [R('review|proofread|check|quality|tell|inform|extension'), 'You protected quality and communicated.', 'Mention quality checks and telling people early if something slips.']],
      'I keep one list of every deliverable with its deadline and the person waiting for it, and I block time in my calendar for deep work, usually mornings. Each week I rank tasks by deadline and impact: something a client or class depends on tomorrow comes before an internal report due next week. I break big pieces into small steps, such as research, outline, draft and edit, so progress is visible. I always leave time to proofread or have a colleague review important work. If I see a deadline is at risk, I tell the person early and propose a new date, rather than surprising them.'),
    tech('Tell me how you would research a topic you know nothing about, quickly and reliably.', 'Research skills', 'Media, law, research and policy roles all test fast, reliable research.',
      ['Start broad with reliable overviews, then go to primary sources', 'Evaluate sources: authority, date, evidence', 'Organise notes, cite, and check with an expert if possible'],
      [[R('overview|start with|background|broad|introduct'), 'You started with an overview.', 'Start with a reliable overview to understand the basics.'],
       [R('primary|official|journal|data|original|report'), 'You went to primary sources.', 'Go to primary sources: official reports, data, journal articles.'],
       [R('date|credib|reliab|bias|cross.check|verify|expert|cite'), 'You evaluated sources critically.', 'Evaluate sources for credibility and date, and cross-check key facts.']],
      'I would start broad with reliable overviews, such as review articles, official explainers or a good textbook chapter, to learn the key terms and debates. Then I would go to primary sources: official data, reports, court judgments or peer-reviewed studies, checking who produced them, when, and what evidence they use. I would keep notes in one document organised by question, with every source and link, and cross-check any important figure with a second independent source. If possible I would ask an expert to review my summary for 15 minutes. Finally I would write a short summary stating what is known, uncertain and disputed.')
  ]);
  B.general.push(
    tech('Tell me about a time you used technology or a tool to work smarter.', 'Digital skills', 'Every employer wants graduates who use digital tools to save time and improve quality.',
      ['The task and the tool', 'How you used it, step by step', 'The time saved or quality gained'],
      [[R('excel|sheet|power bi|python|canva|chatgpt|ai|software|app|tool|automat'), 'You named a specific tool.', 'Name the specific tool you used.'],
       [R('i (built|set up|created|automated|used|learned)'), 'You explained what you did with it.', 'Explain what you did with it.'],
       [R('\\d|saved|faster|hours|minutes|fewer errors'), 'You quantified the benefit.', 'Quantify the time saved or quality gained.']],
      'In my internship, the team prepared a weekly sales report by copying numbers from five branch emails into a spreadsheet, which took about three hours each Monday and often had errors. I set up a shared Google Form for branches to submit figures, connected it to a sheet with formulas, and built a simple dashboard with charts. The weekly report now takes about 20 minutes, errors disappeared, and the manager can check figures any day of the week. It taught me to look for repeated manual tasks, because they are usually the easiest to improve.')
  );
})();
