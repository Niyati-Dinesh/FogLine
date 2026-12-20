# FogLine

**A web app for protecting multi-leg winter journeys when fog breaks your connection.**

Every winter, dense fog across North India slows down morning trains by 30 to 60 minutes. If you are taking a single direct train, a delay is just an annoyance. If you have a connecting train at a junction like Lucknow or Kanpur, that same delay quietly eats your layover buffer—leaving you stranded on a platform while your onward train leaves without you. Most rail apps only tell you a train is late after the damage is done, leaving you scrambling through timetables on your phone to figure out what still connects. I wanted a tool that would watch the weather ahead of time, calculate whether a connection would actually survive, and lay out realistic backup routes before things fall apart.

---

**Problem**  
How can travelers spot cascading connection failures caused by winter fog early—and find reliable backup routes without manually cross-checking timetables?

**Outcome**  
Built and deployed a full-stack serverless app on AWS that tracks live junction visibility, propagates delays across trip legs, computes ranked recovery routes, and alerts family automatically.

**Role**  
Solo designer & full-stack developer

**Stack**  
React, Vite, Tailwind CSS, AWS Amplify, AWS Lambda (Python), DynamoDB, Amazon Bedrock, EventBridge, Amazon SNS, OpenWeatherMap

---

### One delayed train breaks the whole trip

When planning a two-leg journey—say, New Delhi to Lucknow, then Lucknow to Gorakhpur—passengers usually look at the scheduled layover and assume 40 minutes is plenty of time. In winter fog, it rarely is.

A visibility drop to 200 meters at the junction slows down the inbound train, which shrinks the transfer window below the 15 minutes needed to switch platforms (or 45 minutes across terminals). By the time the first train pulls in, the second train is already gone. Checking departure boards one train at a time misses the chain reaction between legs.

### The solution: a connection survival tracker and route recovery engine

FogLine models a journey as three connected steps: the inbound leg, the junction transfer, and the onward leg.

* **Live visibility & delay cascade:** FogLine pulls current visibility at the transfer station from OpenWeatherMap and estimates how much delay will ripple into the layover. Instead of showing raw weather numbers alone, it gives a clear verdict—**Safe**, **Tight**, or **Critical**—alongside a connection survival percentage and exact minutes to spare.
* **Graph-based recovery options:** When a connection drops into **Tight** or **Critical**, a time-dependent shortest-path search runs over corridor timetables to surface three distinct alternatives:
  * **Plan A (Earliest Arrival):** Gets you to your destination fastest if you can make a tighter transfer.
  * **Plan B (Most Reliable):** Trades a slightly later arrival for a much safer buffer and lower fog sensitivity.
  * **Plan C (Direct Bypass):** Skips the junction transfer completely on a direct corridor train.
* **Plain-language trade-offs:** Instead of leaving travelers to compare raw numbers on their own, Amazon Bedrock (`amazon.nova-lite-v1:0`) summarizes the trade-off between Plan A, B, and C in two sentences and drafts a calm status update ready to send home.

### Testing "what-if" mornings and keeping family in the loop

Because fog shifts quickly—and because hackathon judges or travelers planning ahead might want to test worst-case weather—I built an interactive **Condition Simulator** directly into the dashboard. Dragging the visibility slider down to `150 m` updates the live sky backdrop, recalculates the three-leg cascade, and recomputes the recovery table on the spot.

Travelers also rarely deal with delays alone; someone is usually waiting at the destination wondering when you will arrive. FogLine pairs background monitoring (an EventBridge rule checking active trips every 15 minutes) with a one-click **Send SNS Alert** button on the dashboard, so you can pick a backup train and email the updated plan to family in one step.

---

### Architecture & Setup

```text
├── frontend/                  # React + Vite + Tailwind CSS client (AWS Amplify)
│   ├── src/
│   │   └── components/        # LandingPage, DashboardPage, AtmosphericStage, TripCreationModal
│   └── .env.example
└── backend/                   # AWS Lambda Python functions
    ├── create_trip/           # Stores new multi-leg itineraries in DynamoDB
    ├── get_trip/              # Fetches trip state and evaluation history
    └── evaluate_risk/         # OpenWeatherMap lookup, cascade math, graph search, Bedrock & SNS
