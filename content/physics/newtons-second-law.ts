import type { TopicDef } from "../types";

/**
 * ZIMSEC O-Level Physics — Forces and motion: Newton's Second Law.
 * STATUS: pilot draft written for the NEXORA MVP. Must be reviewed by a qualified
 * O-Level Physics teacher against the current ZIMSEC syllabus before real learners use it.
 */
export const newtonsSecondLaw: TopicDef = {
  code: "PHYS.FM.N2L",
  slug: "newtons-second-law",
  title: "Newton's Second Law",
  summary:
    "How a resultant force changes an object's motion, and how to use F = ma with forces, masses and accelerations.",
  formLevel: 3,
  parentCode: "PHYS.FM",
  status: "available",
  reviewStatus: "draft",
  prerequisiteCodes: ["PHYS.FM.KINEMATICS", "PHYS.FM.N1L"],
  objectives: [
    /* ─────────────── Objective 1 — what a resultant force does ─────────────── */
    {
      code: "PHYS.N2L.O1",
      shortLabel: "Force causes acceleration",
      statement:
        "Explain that a resultant force causes an object to accelerate, that a larger mass accelerates less for the same force, and that zero resultant force means constant velocity.",
      misconceptions: [
        {
          code: "PHYS.N2L.FORCE_FOR_MOTION",
          label: "Thinks a force is needed to keep things moving",
          description:
            "Believes an object needs a forward resultant force just to keep moving at a steady speed, so motion must mean an unbalanced force.",
        },
        {
          code: "PHYS.N2L.MASS_ACCEL_DIRECT",
          label: "Thinks more mass means more acceleration",
          description:
            "Believes a heavier object accelerates more for the same resultant force, instead of less.",
        },
      ],
      chunks: [
        {
          code: "PHYS.N2L.O1.EXPLAIN",
          kind: "explanation",
          title: "Forces change motion",
          body: `Newton's Second Law tells us what a **resultant force** does: it makes an object **accelerate** — speed up, slow down or change direction.

The resultant (or net) force is what is left after all the forces on an object are combined. If the forces are balanced, the resultant force is zero.

- Resultant force **zero** → the object stays at rest, or keeps moving at a **constant velocity**.
- Resultant force **not zero** → the object **accelerates** in the direction of the resultant force.

For the same resultant force, a larger mass gets a **smaller** acceleration. We write this as $a = \\frac{F}{m}$, or more commonly $F = ma$.`,
        },
        {
          code: "PHYS.N2L.O1.LOCAL",
          kind: "local_example",
          title: "A kombi on Samora Machel Avenue",
          body: `A kombi pulls away from the rank. The engine's driving force is bigger than the friction and air resistance, so there is a **forward resultant force** and the kombi **speeds up**.

Once it is cruising at a steady 60 km/h, the driving force **equals** the resistive forces. The resultant force is now **zero** — and the kombi keeps moving at a constant velocity. It does **not** need an extra forward push to keep going.

When the driver brakes, the resultant force points **backwards**, so the kombi slows down.`,
        },
        {
          code: "PHYS.N2L.O1.ALT",
          kind: "alt_explanation",
          title: "Think about the scotch cart",
          body: `Picture two donkeys pulling a scotch cart with the same pull.

- An **empty** cart (small mass) speeds up quickly.
- A cart loaded with bags of maize (large mass) speeds up slowly.

Same force, more mass → less acceleration. That is why $a = \\frac{F}{m}$: mass is on the **bottom** of the fraction.

And once the cart is rolling at a steady speed, the donkeys only need to pull hard enough to **balance** friction. Balanced forces do not stop motion — they keep the velocity constant.`,
        },
        {
          code: "PHYS.N2L.O1.SUMMARY",
          kind: "summary",
          title: "Quick recap",
          body: `- A resultant force causes **acceleration**, not motion itself.
- Zero resultant force → constant velocity (or at rest).
- Same force, bigger mass → smaller acceleration: $a = \\frac{F}{m}$.`,
        },
        {
          code: "PHYS.N2L.O1.REM.FORCE_FOR_MOTION",
          kind: "remediation",
          misconception: "PHYS.N2L.FORCE_FOR_MOTION",
          title: "Moving does not need an unbalanced force",
          body: `It feels as if things need a push to keep moving — because on Earth friction is almost always acting to slow them down.

Imagine a marble rolling on a very smooth, level floor. With almost no friction it keeps rolling for a long time **without** any push. Nothing is needed to keep it moving; something (friction) is needed to **stop** it.

So when a bus travels at a **steady** speed, the driving force is only **balancing** friction and air resistance. The resultant force is **zero**. A forward resultant force would make the bus **speed up**, not just keep moving.`,
        },
        {
          code: "PHYS.N2L.O1.REM.MASS_ACCEL_DIRECT",
          kind: "remediation",
          misconception: "PHYS.N2L.MASS_ACCEL_DIRECT",
          title: "Heavier means harder to accelerate",
          body: `Try pushing an empty wheelbarrow and then one full of bricks with the **same** effort. The full one is much harder to get moving — it accelerates **less**.

Mass measures how much an object **resists** a change in motion. In $a = \\frac{F}{m}$, a bigger $m$ on the bottom makes $a$ **smaller**. If the mass is three times bigger and the force is the same, the acceleration is three times **smaller**.`,
        },
      ],
      questions: [
        {
          code: "PHYS.N2L.O1.Q1",
          type: "mcq",
          role: "diagnostic",
          difficulty: 2,
          stem: "A kombi travels along a straight, flat road at a constant 60 km/h. The driving force from the engine is equal to the total resistive force. What is the resultant force on the kombi?",
          options: [
            { label: "A", body: "Zero", correct: true },
            {
              label: "B",
              body: "Forwards, because the kombi is moving forwards",
              misconception: "PHYS.N2L.FORCE_FOR_MOTION",
            },
            { label: "C", body: "Backwards, because friction acts on it" },
            { label: "D", body: "Equal to the weight of the kombi" },
          ],
          hints: [
            "Compare the size of the forward force with the size of the backward forces.",
            "If two opposite forces are equal, what is left when you combine them?",
          ],
          solution:
            "The driving force and the resistive forces are equal and opposite, so they cancel: the resultant force is **zero**. That is exactly why the kombi moves at a constant velocity.",
        },
        {
          code: "PHYS.N2L.O1.Q2",
          type: "mcq",
          role: "diagnostic",
          difficulty: 3,
          stem: "The same resultant force of 200 N acts on an empty scotch cart (mass 100 kg) and on the same cart loaded with maize (total mass 400 kg). Which statement is correct?",
          options: [
            { label: "A", body: "The empty cart has the greater acceleration", correct: true },
            {
              label: "B",
              body: "The loaded cart has the greater acceleration because it is heavier",
              misconception: "PHYS.N2L.MASS_ACCEL_DIRECT",
            },
            { label: "C", body: "Both have the same acceleration because the force is the same" },
            { label: "D", body: "Neither cart accelerates" },
          ],
          hints: [
            "Use $a = \\frac{F}{m}$. Which mass is bigger?",
            "Empty cart: $a = \\frac{200}{100}$. Loaded cart: $a = \\frac{200}{400}$.",
          ],
          solution:
            "Empty cart: $a = 200 ÷ 100 = 2$ m/s². Loaded cart: $a = 200 ÷ 400 = 0.5$ m/s². For the same force, the **smaller mass** has the **greater** acceleration.",
        },
        {
          code: "PHYS.N2L.O1.Q3",
          type: "mcq",
          role: "practice",
          difficulty: 1,
          stem: "Which of these is a correct statement of Newton's Second Law?",
          options: [
            {
              label: "A",
              body: "The acceleration of an object is proportional to the resultant force and inversely proportional to its mass",
              correct: true,
            },
            {
              label: "B",
              body: "A force is needed to keep an object moving at constant speed",
              misconception: "PHYS.N2L.FORCE_FOR_MOTION",
            },
            { label: "C", body: "The acceleration of an object is proportional to its mass" },
            { label: "D", body: "Every action has an equal and opposite reaction" },
          ],
          hints: [
            "The law links three quantities: force, mass and acceleration.",
            "Option D is a different law — which one?",
          ],
          solution:
            "Newton's Second Law: $a$ is proportional to the resultant force $F$ and inversely proportional to the mass $m$ — written $F = ma$. Option D is Newton's **Third** Law.",
        },
        {
          code: "PHYS.N2L.O1.Q4",
          type: "mcq",
          role: "practice",
          difficulty: 2,
          stem: "A ZUPCO bus moves at a constant velocity along a flat road. Which statement is true?",
          options: [
            { label: "A", body: "The driving force equals the total resistive force", correct: true },
            {
              label: "B",
              body: "The driving force is greater than the total resistive force",
              misconception: "PHYS.N2L.FORCE_FOR_MOTION",
            },
            { label: "C", body: "No forces act on the bus" },
            { label: "D", body: "The resistive force is greater than the driving force" },
          ],
          hints: [
            "Constant velocity means the acceleration is zero.",
            "If $a = 0$, then $F = ma$ tells you the resultant force is…?",
          ],
          solution:
            "Constant velocity → $a = 0$ → resultant force $= 0$. Forces still act, but they are **balanced**: driving force = resistive force.",
        },
        {
          code: "PHYS.N2L.O1.Q5",
          type: "mcq",
          role: "practice",
          difficulty: 3,
          stem: "A marble is rolled across a very smooth, level floor where friction is almost zero. What happens after it leaves your hand?",
          options: [
            { label: "A", body: "It keeps moving at almost constant velocity", correct: true },
            {
              label: "B",
              body: "It slows down quickly because the force from your hand has run out",
              misconception: "PHYS.N2L.FORCE_FOR_MOTION",
            },
            { label: "C", body: "It keeps speeding up" },
            { label: "D", body: "It stops immediately" },
          ],
          hints: [
            "After it leaves your hand, which horizontal forces still act on the marble?",
            "With (almost) no resultant force, the acceleration is (almost) zero.",
          ],
          solution:
            "Once released, (almost) no horizontal force acts, so the resultant force is about zero and the marble keeps its velocity. A moving object does not need a force to keep moving.",
        },
        {
          code: "PHYS.N2L.O1.V1",
          type: "mcq",
          role: "verification",
          difficulty: 3,
          stem: "A cyclist in Gweru pedals so that the forward force exactly balances air resistance and friction. What happens to the cyclist's motion?",
          options: [
            { label: "A", body: "The cyclist keeps moving at a constant velocity", correct: true },
            {
              label: "B",
              body: "The cyclist gradually slows down because there is no forward resultant force",
              misconception: "PHYS.N2L.FORCE_FOR_MOTION",
            },
            { label: "C", body: "The cyclist speeds up" },
            { label: "D", body: "The cyclist stops immediately" },
          ],
          hints: ["Balanced forces → resultant force?", "Zero resultant force → acceleration?"],
          solution:
            "Balanced forces give zero resultant force, so the acceleration is zero and the cyclist continues at a **constant velocity**.",
        },
        {
          code: "PHYS.N2L.O1.V2",
          type: "mcq",
          role: "verification",
          difficulty: 3,
          stem: "A resultant force gives a 2 kg trolley an acceleration of 3 m/s². The same resultant force acts on a 6 kg trolley. What is its acceleration?",
          options: [
            { label: "A", body: "1 m/s²", correct: true },
            { label: "B", body: "9 m/s²", misconception: "PHYS.N2L.MASS_ACCEL_DIRECT" },
            { label: "C", body: "3 m/s²" },
            { label: "D", body: "18 m/s²" },
          ],
          hints: [
            "First find the force: $F = ma = 2 × 3$.",
            "Then use $a = \\frac{F}{m}$ with the new mass.",
          ],
          solution:
            "$F = 2 × 3 = 6$ N. For the 6 kg trolley: $a = 6 ÷ 6 = 1$ m/s². Three times the mass → one third of the acceleration.",
        },
      ],
    },

    /* ─────────────── Objective 2 — calculations with F = ma ─────────────── */
    {
      code: "PHYS.N2L.O2",
      shortLabel: "Calculate with F = ma",
      statement:
        "Use F = ma to calculate force, mass or acceleration, rearranging correctly and using SI units (N, kg, m/s²).",
      misconceptions: [
        {
          code: "PHYS.N2L.FORMULA_REARRANGE",
          label: "Rearranges F = ma incorrectly",
          description:
            "Multiplies or divides the wrong way round when making m or a the subject (e.g. a = F × m or a = m ÷ F).",
        },
        {
          code: "PHYS.N2L.UNIT_GRAMS",
          label: "Uses grams instead of kilograms",
          description: "Substitutes a mass in grams into F = ma instead of converting to kilograms first.",
        },
      ],
      chunks: [
        {
          code: "PHYS.N2L.O2.EXPLAIN",
          kind: "explanation",
          title: "Using F = ma",
          body: `$F = ma$ links three quantities:

- $F$ — resultant force, in **newtons (N)**
- $m$ — mass, in **kilograms (kg)**
- $a$ — acceleration, in **metres per second squared (m/s²)**

You can rearrange it to find any one of them:

- $F = m × a$
- $a = F ÷ m$
- $m = F ÷ a$

Always convert to SI units **before** you substitute — for example 500 g = 0.5 kg.`,
        },
        {
          code: "PHYS.N2L.O2.WORKED",
          kind: "worked_example",
          title: "Worked example",
          body: `**A wheelbarrow of maize has a total mass of 60 kg. A resultant force of 30 N acts on it. Find its acceleration.**

- Write the formula: $F = ma$
- Make $a$ the subject: $a = \\frac{F}{m}$
- Substitute: $a = \\frac{30}{60}$
- Answer with units: $a = 0.5$ m/s²

Check: is the answer sensible? A heavy wheelbarrow with a small push should have a small acceleration. ✓`,
        },
        {
          code: "PHYS.N2L.O2.ALT",
          kind: "alt_explanation",
          title: "The F = ma triangle",
          body: `Draw a triangle with $F$ on top and $m$ and $a$ side by side on the bottom.

- Cover $F$: you see $m$ next to $a$ → **multiply**: $F = m × a$
- Cover $a$: you see $F$ over $m$ → **divide**: $a = F ÷ m$
- Cover $m$: you see $F$ over $a$ → **divide**: $m = F ÷ a$

Force is always on **top** — you only ever divide **force** by something.`,
        },
        {
          code: "PHYS.N2L.O2.SUMMARY",
          kind: "summary",
          title: "Quick recap",
          body: `- $F = ma$, $a = F ÷ m$, $m = F ÷ a$
- Units: N, kg, m/s². Convert grams to kilograms first.`,
        },
        {
          code: "PHYS.N2L.O2.REM.FORMULA_REARRANGE",
          kind: "remediation",
          misconception: "PHYS.N2L.FORMULA_REARRANGE",
          title: "Rearranging F = ma safely",
          body: `It looks like the formula was rearranged the wrong way round.

Start from $F = ma$. To get $a$ on its own, **divide both sides by** $m$: $a = \\frac{F}{m}$.

A quick check: force is always on **top**. If your working has the mass on top, or multiplies force by mass to get acceleration, go back a step.

Also check the size of your answer: a 60 kg wheelbarrow pushed with 30 N cannot accelerate at 1 800 m/s²!`,
        },
        {
          code: "PHYS.N2L.O2.REM.UNIT_GRAMS",
          kind: "remediation",
          misconception: "PHYS.N2L.UNIT_GRAMS",
          title: "Convert grams to kilograms first",
          body: `In $F = ma$ the mass **must** be in kilograms, so the force comes out in newtons.

Divide grams by 1 000: 500 g = 0.5 kg, 250 g = 0.25 kg.

Using grams makes the answer 1 000 times too big — a small ball would need thousands of newtons!`,
        },
      ],
      questions: [
        {
          code: "PHYS.N2L.O2.Q1",
          type: "numeric",
          role: "diagnostic",
          difficulty: 2,
          stem: "A kombi of mass 1 500 kg accelerates at 2 m/s². Calculate the resultant force on the kombi.",
          answer: 3000,
          tolerance: 0.005,
          unit: "N",
          commonErrors: [{ value: 750, misconception: "PHYS.N2L.FORMULA_REARRANGE" }],
          hints: ["Which formula links force, mass and acceleration?", "$F = m × a = 1\\,500 × 2$"],
          solution: "$F = ma = 1\\,500 × 2 = 3\\,000$ N.",
        },
        {
          code: "PHYS.N2L.O2.Q2",
          type: "numeric",
          role: "practice",
          difficulty: 2,
          stem: "A wheelbarrow of maize has a total mass of 60 kg. A resultant force of 30 N acts on it. Calculate its acceleration.",
          answer: 0.5,
          tolerance: 0.01,
          unit: "m/s²",
          commonErrors: [
            { value: 1800, misconception: "PHYS.N2L.FORMULA_REARRANGE" },
            { value: 2, misconception: "PHYS.N2L.FORMULA_REARRANGE" },
          ],
          hints: ["Make $a$ the subject of $F = ma$.", "$a = \\frac{F}{m} = \\frac{30}{60}$"],
          solution: "$a = F ÷ m = 30 ÷ 60 = 0.5$ m/s².",
        },
        {
          code: "PHYS.N2L.O2.Q3",
          type: "numeric",
          role: "practice",
          difficulty: 2,
          stem: "A resultant force of 12 N gives a box an acceleration of 4 m/s². Calculate the mass of the box.",
          answer: 3,
          tolerance: 0.01,
          unit: "kg",
          commonErrors: [
            { value: 48, misconception: "PHYS.N2L.FORMULA_REARRANGE" },
            { value: 0.333, misconception: "PHYS.N2L.FORMULA_REARRANGE" },
          ],
          hints: ["Make $m$ the subject of $F = ma$.", "$m = \\frac{F}{a} = \\frac{12}{4}$"],
          solution: "$m = F ÷ a = 12 ÷ 4 = 3$ kg.",
        },
        {
          code: "PHYS.N2L.O2.Q4",
          type: "numeric",
          role: "practice",
          difficulty: 3,
          stem: "A 500 g football is given an acceleration of 8 m/s². Calculate the resultant force on the ball.",
          answer: 4,
          tolerance: 0.01,
          unit: "N",
          commonErrors: [{ value: 4000, misconception: "PHYS.N2L.UNIT_GRAMS" }],
          hints: ["What is 500 g in kilograms?", "$F = 0.5 × 8$"],
          solution: "500 g = 0.5 kg. $F = ma = 0.5 × 8 = 4$ N.",
        },
        {
          code: "PHYS.N2L.O2.V1",
          type: "numeric",
          role: "verification",
          difficulty: 3,
          stem: "A resultant force of 5 000 N acts on a minibus of mass 2 000 kg. Calculate its acceleration.",
          answer: 2.5,
          tolerance: 0.01,
          unit: "m/s²",
          commonErrors: [
            { value: 0.4, misconception: "PHYS.N2L.FORMULA_REARRANGE" },
            { value: 10000000, misconception: "PHYS.N2L.FORMULA_REARRANGE" },
          ],
          hints: ["Make $a$ the subject.", "$a = \\frac{5\\,000}{2\\,000}$"],
          solution: "$a = F ÷ m = 5\\,000 ÷ 2\\,000 = 2.5$ m/s².",
        },
        {
          code: "PHYS.N2L.O2.V2",
          type: "numeric",
          role: "verification",
          difficulty: 3,
          stem: "A 250 g toy car accelerates at 6 m/s². Calculate the resultant force on the toy car.",
          answer: 1.5,
          tolerance: 0.01,
          unit: "N",
          commonErrors: [{ value: 1500, misconception: "PHYS.N2L.UNIT_GRAMS" }],
          hints: ["Convert 250 g to kilograms first.", "$F = 0.25 × 6$"],
          solution: "250 g = 0.25 kg. $F = ma = 0.25 × 6 = 1.5$ N.",
        },
      ],
    },

    /* ─────────────── Objective 3 — resultant force from several forces ─────────────── */
    {
      code: "PHYS.N2L.O3",
      shortLabel: "Use the resultant force",
      statement:
        "Find the resultant of forces acting along a line (e.g. driving force and friction) and use it in F = ma.",
      misconceptions: [
        {
          code: "PHYS.N2L.APPLIED_NOT_RESULTANT",
          label: "Uses the applied force, not the resultant",
          description: "Substitutes the forward (applied) force into F = ma and ignores friction or resistance.",
        },
        {
          code: "PHYS.N2L.ADD_OPPOSING",
          label: "Adds opposing forces",
          description: "Adds forces that act in opposite directions instead of subtracting them.",
        },
      ],
      chunks: [
        {
          code: "PHYS.N2L.O3.EXPLAIN",
          kind: "explanation",
          title: "F in F = ma is the resultant force",
          body: `Real objects usually have more than one force on them. The $F$ in $F = ma$ is always the **resultant** force.

For forces along one line:

- Forces in the **same** direction → **add** them.
- Forces in **opposite** directions → **subtract** the smaller from the larger. The resultant points the way of the larger force.

Then use the resultant in $F = ma$.`,
        },
        {
          code: "PHYS.N2L.O3.WORKED",
          kind: "worked_example",
          title: "Worked example: oxen and a scotch cart",
          body: `**Oxen pull a scotch cart forward with 900 N. Friction acts backwards with 300 N. The cart and load have a mass of 300 kg. Find the acceleration.**

- Resultant force: $900 - 300 = 600$ N forwards
- $a = \\frac{F}{m} = \\frac{600}{300}$
- $a = 2$ m/s² forwards

Notice: using 900 N would give 3 m/s² — too big, because it ignores friction.`,
        },
        {
          code: "PHYS.N2L.O3.ALT",
          kind: "alt_explanation",
          title: "A tug-of-war picture",
          body: `Think of a tug-of-war at school. Team A pulls left with 500 N, team B pulls right with 450 N.

The rope does not feel 950 N of "push" in one direction — the teams **work against each other**. What matters is the **difference**: 50 N to the left. That leftover is the resultant force, and it is the only force that makes the rope accelerate.

Driving force versus friction works the same way: forward force **minus** backward force.`,
        },
        {
          code: "PHYS.N2L.O3.SUMMARY",
          kind: "summary",
          title: "Quick recap",
          body: `- Opposite directions → subtract. Same direction → add.
- Use the **resultant** in $F = ma$, never just the applied force.`,
        },
        {
          code: "PHYS.N2L.O3.REM.APPLIED_NOT_RESULTANT",
          kind: "remediation",
          misconception: "PHYS.N2L.APPLIED_NOT_RESULTANT",
          title: "Don't forget friction",
          body: `It looks like the forward force was used on its own. But friction (or air resistance) is pulling **backwards** at the same time.

The object only "feels" what is left over: **forward force − resistive force**. That leftover is the resultant force, and only that goes into $F = ma$.

Step 1 is always: find the resultant force. Step 2: $a = F ÷ m$.`,
        },
        {
          code: "PHYS.N2L.O3.REM.ADD_OPPOSING",
          kind: "remediation",
          misconception: "PHYS.N2L.ADD_OPPOSING",
          title: "Opposite forces work against each other",
          body: `It looks like forces in **opposite** directions were added together.

Friction acts **against** the motion, so it **reduces** the effect of the forward force. Subtract: forward − backward.

Only add forces when they point the **same** way — for example two people pushing a car from behind.`,
        },
      ],
      questions: [
        {
          code: "PHYS.N2L.O3.Q1",
          type: "numeric",
          role: "diagnostic",
          difficulty: 3,
          stem: "Oxen pull a scotch cart forward with a force of 900 N. Friction opposes the motion with a force of 300 N. The cart and load have a total mass of 300 kg. Calculate the acceleration of the cart.",
          answer: 2,
          tolerance: 0.01,
          unit: "m/s²",
          commonErrors: [
            { value: 3, misconception: "PHYS.N2L.APPLIED_NOT_RESULTANT" },
            { value: 4, misconception: "PHYS.N2L.ADD_OPPOSING" },
          ],
          hints: [
            "First find the resultant force: the forces act in opposite directions.",
            "Resultant $= 900 - 300$. Then $a = \\frac{F}{m}$.",
          ],
          solution: "Resultant $= 900 - 300 = 600$ N. $a = 600 ÷ 300 = 2$ m/s².",
        },
        {
          code: "PHYS.N2L.O3.Q2",
          type: "mcq",
          role: "practice",
          difficulty: 1,
          stem: "A trolley is pushed forwards with a force of 50 N while friction of 20 N acts backwards. What is the resultant force?",
          options: [
            { label: "A", body: "30 N forwards", correct: true },
            { label: "B", body: "70 N forwards", misconception: "PHYS.N2L.ADD_OPPOSING" },
            { label: "C", body: "50 N forwards", misconception: "PHYS.N2L.APPLIED_NOT_RESULTANT" },
            { label: "D", body: "30 N backwards" },
          ],
          hints: ["The two forces point in opposite directions.", "Subtract the smaller from the larger."],
          solution: "$50 - 20 = 30$ N, in the direction of the larger force — **forwards**.",
        },
        {
          code: "PHYS.N2L.O3.Q3",
          type: "numeric",
          role: "practice",
          difficulty: 3,
          stem: "A bicycle and rider have a total mass of 80 kg. The rider produces a forward force of 200 N and the resistive forces total 120 N. Calculate the acceleration.",
          answer: 1,
          tolerance: 0.01,
          unit: "m/s²",
          commonErrors: [
            { value: 2.5, misconception: "PHYS.N2L.APPLIED_NOT_RESULTANT" },
            { value: 4, misconception: "PHYS.N2L.ADD_OPPOSING" },
          ],
          hints: ["Resultant force $= 200 - 120$.", "$a = \\frac{80}{80}$"],
          solution: "Resultant $= 200 - 120 = 80$ N. $a = 80 ÷ 80 = 1$ m/s².",
        },
        {
          code: "PHYS.N2L.O3.Q4",
          type: "numeric",
          role: "practice",
          difficulty: 3,
          stem: "A car of mass 1 200 kg has a driving force of 3 000 N and total resistive forces of 600 N. Calculate its acceleration.",
          answer: 2,
          tolerance: 0.01,
          unit: "m/s²",
          commonErrors: [
            { value: 2.5, misconception: "PHYS.N2L.APPLIED_NOT_RESULTANT" },
            { value: 3, misconception: "PHYS.N2L.ADD_OPPOSING" },
          ],
          hints: ["Resultant force $= 3\\,000 - 600$.", "$a = \\frac{2\\,400}{1\\,200}$"],
          solution: "Resultant $= 3\\,000 - 600 = 2\\,400$ N. $a = 2\\,400 ÷ 1\\,200 = 2$ m/s².",
        },
        {
          code: "PHYS.N2L.O3.V1",
          type: "numeric",
          role: "verification",
          difficulty: 3,
          stem: "A loaded wheelbarrow of mass 50 kg is pushed with a force of 120 N. Friction is 45 N. Calculate the acceleration of the wheelbarrow.",
          answer: 1.5,
          tolerance: 0.01,
          unit: "m/s²",
          commonErrors: [
            { value: 2.4, misconception: "PHYS.N2L.APPLIED_NOT_RESULTANT" },
            { value: 3.3, misconception: "PHYS.N2L.ADD_OPPOSING" },
          ],
          hints: ["Find the resultant force first.", "$a = \\frac{120 - 45}{50}$"],
          solution: "Resultant $= 120 - 45 = 75$ N. $a = 75 ÷ 50 = 1.5$ m/s².",
        },
        {
          code: "PHYS.N2L.O3.V2",
          type: "numeric",
          role: "verification",
          difficulty: 4,
          stem: "A ZUPCO bus of mass 10 000 kg has a driving force of 18 000 N and resistive forces of 8 000 N. Calculate its acceleration.",
          answer: 1,
          tolerance: 0.01,
          unit: "m/s²",
          commonErrors: [
            { value: 1.8, misconception: "PHYS.N2L.APPLIED_NOT_RESULTANT" },
            { value: 2.6, misconception: "PHYS.N2L.ADD_OPPOSING" },
          ],
          hints: ["Resultant $= 18\\,000 - 8\\,000$.", "$a = \\frac{10\\,000}{10\\,000}$"],
          solution: "Resultant $= 18\\,000 - 8\\,000 = 10\\,000$ N. $a = 10\\,000 ÷ 10\\,000 = 1$ m/s².",
        },
      ],
    },
  ],
};
