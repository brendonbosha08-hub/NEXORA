import type { TopicDef } from "../types";

/**
 * ZIMSEC O-Level Mathematics — Algebra: Linear equations.
 * STATUS: pilot draft written for the NEXORA MVP. Must be reviewed by a qualified
 * O-Level Mathematics teacher against the current ZIMSEC syllabus before real learners use it.
 */
export const linearEquations: TopicDef = {
  code: "MATH.ALG.LINEAR",
  slug: "linear-equations",
  title: "Linear equations",
  summary: "Solving equations in one unknown: inverse operations, brackets, unknowns on both sides, and forming equations from real situations.",
  formLevel: 3,
  parentCode: "MATH.ALG",
  status: "available",
  reviewStatus: "draft",
  prerequisiteCodes: [],
  objectives: [
    /* ─────────────── Objective 1 — inverse operations ─────────────── */
    {
      code: "MATH.LIN.O1",
      shortLabel: "Solve with inverse operations",
      statement:
        "Solve one- and two-step linear equations such as 3x + 5 = 20 by doing the same inverse operation to both sides, in the right order.",
      misconceptions: [
        {
          code: "MATH.LIN.SAME_OPERATION",
          label: "Uses the same operation instead of the inverse",
          description:
            "To remove '+ 5' it adds 5 again, or to undo '× 3' it multiplies by 3 again, instead of using the opposite operation.",
        },
        {
          code: "MATH.LIN.DIVIDE_FIRST",
          label: "Divides before removing the constant",
          description:
            "In 3x + 5 = 20 it divides only part of the equation first (e.g. x + 5 = 20 ÷ 3), so the division is not applied to every term.",
        },
      ],
      chunks: [
        {
          code: "MATH.LIN.O1.EXPLAIN",
          kind: "explanation",
          title: "Keep the balance",
          body: `An equation is like a **balance**: the left side and the right side have the same value. To find the unknown, you **undo** what has been done to it, and whatever you do to one side you **must do to the other**.

Every operation has an **inverse** (opposite):

- $+$ is undone by $-$
- $×$ is undone by $÷$

To solve $3x + 5 = 20$, undo the operations in **reverse order**: the $+5$ was done last, so remove it first.

- Subtract 5 from both sides: $3x = 15$
- Divide both sides by 3: $x = 5$
- Check: $3 × 5 + 5 = 20$ ✓`,
        },
        {
          code: "MATH.LIN.O1.LOCAL",
          kind: "local_example",
          title: "Airtime bundles",
          body: `Tendai buys 3 identical data bundles and a \\$5 airtime top-up. She pays \\$20 altogether. How much is one bundle?

Let one bundle cost $x$ dollars: $3x + 5 = 20$.

- Take away the top-up first (subtract 5 from both sides): $3x = 15$
- Share the rest equally between 3 bundles (divide both sides by 3): $x = 5$

One bundle costs **\\$5**. Check: 3 bundles × \\$5 + \\$5 = \\$20 ✓`,
        },
        {
          code: "MATH.LIN.O1.ALT",
          kind: "alt_explanation",
          title: "Unwrap it like a parcel",
          body: `Think of $x$ as a gift wrapped in layers. In $3x + 5 = 20$, first $x$ was **multiplied by 3**, then **5 was added**.

To unwrap it, remove the **outside layer first**:

- The last thing done was "+ 5" → do the opposite, **− 5**, to both sides: $3x = 15$
- The first thing done was "× 3" → do the opposite, **÷ 3**, to both sides: $x = 5$

Opposite operation, reverse order, both sides.`,
        },
        {
          code: "MATH.LIN.O1.SUMMARY",
          kind: "summary",
          title: "Quick recap",
          body: `- Do the **same** thing to **both** sides.
- Use the **inverse**: $+ ↔ -$, $× ↔ ÷$.
- Undo in **reverse order**: constants first, then the number in front of $x$.
- Always **check** by substituting your answer back.`,
        },
        {
          code: "MATH.LIN.O1.REM.SAME_OPERATION",
          kind: "remediation",
          misconception: "MATH.LIN.SAME_OPERATION",
          title: "To remove something, do the opposite",
          body: `If someone gives you \\$5 and you want to get back to what you had, you **give back** \\$5 — you don't take another \\$5.

It's the same in an equation. In $x + 7 = 12$, the $+7$ is removed by **subtracting** 7: $x = 12 - 7 = 5$.

In $4x = 28$, the "$× 4$" is removed by **dividing** by 4: $x = 28 ÷ 4 = 7$.

Quick test: put your answer back in. If $x + 7 = 12$ and you got $x = 19$, then $19 + 7 = 26$, not 12 — so the operation was the wrong way round.`,
        },
        {
          code: "MATH.LIN.O1.REM.DIVIDE_FIRST",
          kind: "remediation",
          misconception: "MATH.LIN.DIVIDE_FIRST",
          title: "Divide everything, or remove the constant first",
          body: `In $3x + 5 = 20$, if you divide by 3 you must divide **every term**: $x + \\frac{5}{3} = \\frac{20}{3}$ — messy!

It is much easier to remove the **$+5$ first**:

- $3x + 5 = 20$
- $3x = 15$ (subtract 5 from both sides)
- $x = 5$ (divide both sides by 3)

Writing $x + 5 = 20 ÷ 3$ is wrong, because the 5 was not divided too. Constants first, then divide.`,
        },
      ],
      questions: [
        {
          code: "MATH.LIN.O1.Q1",
          type: "numeric",
          role: "diagnostic",
          difficulty: 2,
          stem: "Solve $3x + 5 = 20$. What is $x$?",
          answer: 5,
          tolerance: 0.001,
          unit: "",
          commonErrors: [
            { value: 25 / 3, misconception: "MATH.LIN.SAME_OPERATION" },
            { value: 5 / 3, misconception: "MATH.LIN.DIVIDE_FIRST" },
          ],
          hints: ["What was done to $x$ last? Undo that first.", "Subtract 5 from both sides, then divide both sides by 3."],
          solution: "$3x + 5 = 20$ → subtract 5 from both sides: $3x = 15$ → divide both sides by 3: $x = 5$. Check: $3 × 5 + 5 = 20$ ✓",
        },
        {
          code: "MATH.LIN.O1.Q2",
          type: "mcq",
          role: "diagnostic",
          difficulty: 1,
          stem: "What is the first step to solve $x + 9 = 15$?",
          options: [
            { label: "A", body: "Subtract 9 from both sides", correct: true },
            { label: "B", body: "Add 9 to both sides", misconception: "MATH.LIN.SAME_OPERATION" },
            { label: "C", body: "Subtract 9 from the left side only" },
            { label: "D", body: "Divide both sides by 9" },
          ],
          hints: ["Which operation is attached to $x$?", "The inverse of adding 9 is…?"],
          solution: "The $+9$ is undone by **subtracting 9 from both sides**: $x = 15 - 9 = 6$.",
        },
        {
          code: "MATH.LIN.O1.Q3",
          type: "numeric",
          role: "practice",
          difficulty: 1,
          stem: "Solve $x - 8 = 14$.",
          answer: 22,
          tolerance: 0.001,
          unit: "",
          commonErrors: [{ value: 6, misconception: "MATH.LIN.SAME_OPERATION" }],
          hints: ["The 8 is being subtracted. What is the inverse of subtracting?", "Add 8 to both sides."],
          solution: "Add 8 to both sides: $x = 14 + 8 = 22$. Check: $22 - 8 = 14$ ✓",
        },
        {
          code: "MATH.LIN.O1.Q4",
          type: "numeric",
          role: "practice",
          difficulty: 1,
          stem: "Solve $6x = 42$.",
          answer: 7,
          tolerance: 0.001,
          unit: "",
          commonErrors: [
            { value: 252, misconception: "MATH.LIN.SAME_OPERATION" },
            { value: 36, misconception: "MATH.LIN.SAME_OPERATION" },
          ],
          hints: ["$6x$ means 6 × $x$.", "Divide both sides by 6."],
          solution: "Divide both sides by 6: $x = 42 ÷ 6 = 7$.",
        },
        {
          code: "MATH.LIN.O1.Q5",
          type: "mcq",
          role: "practice",
          difficulty: 2,
          stem: "Rudo is solving $4x + 3 = 23$. Which working is correct?",
          options: [
            { label: "A", body: "$4x = 20$, so $x = 5$", correct: true },
            { label: "B", body: "$x + 3 = 23 ÷ 4$, so $x = 2.75$", misconception: "MATH.LIN.DIVIDE_FIRST" },
            { label: "C", body: "$4x = 26$, so $x = 6.5$", misconception: "MATH.LIN.SAME_OPERATION" },
            { label: "D", body: "$4x = 23$, so $x = 5.75$" },
          ],
          hints: ["Remove the $+3$ first.", "Subtract 3 from both sides, then divide by 4."],
          solution: "$4x + 3 = 23$ → $4x = 20$ → $x = 5$. Check: $4 × 5 + 3 = 23$ ✓",
        },
        {
          code: "MATH.LIN.O1.Q6",
          type: "numeric",
          role: "practice",
          difficulty: 2,
          stem: "Solve $5x - 4 = 31$.",
          answer: 7,
          tolerance: 0.001,
          unit: "",
          commonErrors: [{ value: 5.4, misconception: "MATH.LIN.SAME_OPERATION" }],
          hints: ["Undo the $-4$ first.", "Add 4 to both sides: $5x = 35$."],
          solution: "Add 4 to both sides: $5x = 35$. Divide both sides by 5: $x = 7$.",
        },
        {
          code: "MATH.LIN.O1.V1",
          type: "numeric",
          role: "verification",
          difficulty: 3,
          stem: "Solve $7x + 6 = 48$.",
          answer: 6,
          tolerance: 0.001,
          unit: "",
          commonErrors: [{ value: 54 / 7, misconception: "MATH.LIN.SAME_OPERATION" }],
          hints: ["Remove the constant first.", "Then divide by 7."],
          solution: "$7x = 42$ → $x = 6$. Check: $7 × 6 + 6 = 48$ ✓",
        },
        {
          code: "MATH.LIN.O1.V2",
          type: "mcq",
          role: "verification",
          difficulty: 3,
          stem: "Which value of $x$ solves $\\frac{x}{3} - 2 = 4$?",
          options: [
            { label: "A", body: "$x = 18$", correct: true },
            { label: "B", body: "$x = 6$" },
            { label: "C", body: "$x = 2$", misconception: "MATH.LIN.SAME_OPERATION" },
            { label: "D", body: "$x = 14$", misconception: "MATH.LIN.DIVIDE_FIRST" },
          ],
          hints: ["Add 2 to both sides first.", "Then undo '÷ 3' by multiplying both sides by 3."],
          solution: "Add 2 to both sides: $\\frac{x}{3} = 6$. Multiply both sides by 3: $x = 18$. Check: $18 ÷ 3 - 2 = 4$ ✓",
        },
      ],
    },

    /* ─────────────── Objective 2 — brackets and unknowns on both sides ─────────────── */
    {
      code: "MATH.LIN.O2",
      shortLabel: "Brackets and both sides",
      statement:
        "Solve linear equations with brackets and with the unknown on both sides, expanding fully and changing signs correctly when moving terms.",
      misconceptions: [
        {
          code: "MATH.LIN.BRACKET_PARTIAL",
          label: "Multiplies only the first term in a bracket",
          description: "Expands 3(x + 4) as 3x + 4 instead of 3x + 12, so not every term inside the bracket is multiplied.",
        },
        {
          code: "MATH.LIN.SIGN_MOVE",
          label: "Keeps the sign when moving a term across",
          description:
            "Moves a term to the other side of the equals sign without changing its sign (e.g. 5x = 2x + 9 becomes 5x + 2x = 9).",
        },
      ],
      chunks: [
        {
          code: "MATH.LIN.O2.EXPLAIN",
          kind: "explanation",
          title: "Expand, collect, solve",
          body: `For harder equations, follow three steps:

- **Expand** any brackets: the number outside multiplies **every** term inside. $3(x + 4) = 3x + 12$
- **Collect** the $x$ terms on one side and the numbers on the other, by doing the same operation to both sides.
- **Solve** with inverse operations.

Example: $3(x + 4) = x + 20$

- Expand: $3x + 12 = x + 20$
- Subtract $x$ from both sides: $2x + 12 = 20$
- Subtract 12 from both sides: $2x = 8$
- Divide by 2: $x = 4$. Check: $3(4 + 4) = 24$ and $4 + 20 = 24$ ✓`,
        },
        {
          code: "MATH.LIN.O2.WORKED",
          kind: "worked_example",
          title: "Worked example",
          body: `**Solve $5x - 3 = 2x + 9$.**

- Subtract $2x$ from both sides: $3x - 3 = 9$
- Add 3 to both sides: $3x = 12$
- Divide both sides by 3: $x = 4$

Check: left $5(4) - 3 = 17$, right $2(4) + 9 = 17$ ✓

Notice we **subtracted** $2x$ — the $+2x$ on the right became $-2x$ on the left.`,
        },
        {
          code: "MATH.LIN.O2.ALT",
          kind: "alt_explanation",
          title: "Bags of oranges",
          body: `Think of $x$ as a bag with an unknown number of oranges.

$5x - 3 = 2x + 9$ means: 5 bags with 3 oranges taken out balance 2 bags plus 9 loose oranges.

Take 2 bags off **both** sides of the balance: 3 bags with 3 taken out balance 9 oranges. Put 3 oranges back on **both** sides: 3 bags balance 12 oranges. So each bag holds **4**.

Removing something from one side means removing it from the other too — that is why a term "changes sign" when it moves.`,
        },
        {
          code: "MATH.LIN.O2.SUMMARY",
          kind: "summary",
          title: "Quick recap",
          body: `- Multiply **every** term inside the bracket: $a(b + c) = ab + ac$.
- Watch negatives: $-2(x - 3) = -2x + 6$.
- Moving a term across the equals sign = doing the inverse to both sides, so its **sign changes**.
- Check by substituting into the **original** equation.`,
        },
        {
          code: "MATH.LIN.O2.REM.BRACKET_PARTIAL",
          kind: "remediation",
          misconception: "MATH.LIN.BRACKET_PARTIAL",
          title: "The outside number multiplies everything inside",
          body: `$3(x + 4)$ means **three lots** of $(x + 4)$:

$(x + 4) + (x + 4) + (x + 4) = 3x + 12$

So the 3 multiplies the $x$ **and** the 4. Writing $3x + 4$ forgets two of the fours.

Picture 3 learners each buying a drink ($x$) and a \\$4 snack. The total is $3x + 12$, not $3x + 4$ — everyone paid for their snack.`,
        },
        {
          code: "MATH.LIN.O2.REM.SIGN_MOVE",
          kind: "remediation",
          misconception: "MATH.LIN.SIGN_MOVE",
          title: "Why the sign changes",
          body: `"Moving a term across" is a shortcut for doing the **same** inverse operation to both sides.

$5x = 2x + 9$

To get rid of $+2x$ on the right, **subtract** $2x$ from both sides:

$5x - 2x = 9$, so $3x = 9$ and $x = 3$.

If you write $5x + 2x = 9$, you have **added** $2x$ to the left but **subtracted** it from the right — the balance is broken. Check: with $x = 3$, $5(3) = 15$ and $2(3) + 9 = 15$ ✓`,
        },
      ],
      questions: [
        {
          code: "MATH.LIN.O2.Q1",
          type: "mcq",
          role: "diagnostic",
          difficulty: 2,
          stem: "Which is the correct expansion of $4(x + 3)$?",
          options: [
            { label: "A", body: "$4x + 12$", correct: true },
            { label: "B", body: "$4x + 3$", misconception: "MATH.LIN.BRACKET_PARTIAL" },
            { label: "C", body: "$x + 12$" },
            { label: "D", body: "$7x$" },
          ],
          hints: ["The 4 multiplies every term inside the bracket.", "$4 × x$ and $4 × 3$."],
          solution: "$4(x + 3) = 4 × x + 4 × 3 = 4x + 12$.",
        },
        {
          code: "MATH.LIN.O2.Q2",
          type: "numeric",
          role: "diagnostic",
          difficulty: 3,
          stem: "Solve $5x = 2x + 9$.",
          answer: 3,
          tolerance: 0.001,
          unit: "",
          commonErrors: [{ value: 9 / 7, misconception: "MATH.LIN.SIGN_MOVE" }],
          hints: ["Get all the $x$ terms on the left.", "Subtract $2x$ from both sides."],
          solution: "Subtract $2x$ from both sides: $3x = 9$, so $x = 3$. Check: $15 = 6 + 9$ ✓",
        },
        {
          code: "MATH.LIN.O2.Q3",
          type: "numeric",
          role: "practice",
          difficulty: 2,
          stem: "Solve $2(x + 5) = 18$.",
          answer: 4,
          tolerance: 0.001,
          unit: "",
          commonErrors: [{ value: 6.5, misconception: "MATH.LIN.BRACKET_PARTIAL" }],
          hints: ["Expand first: $2 × x$ and $2 × 5$.", "$2x + 10 = 18$."],
          solution: "$2x + 10 = 18$ → $2x = 8$ → $x = 4$. (Or divide both sides by 2 first: $x + 5 = 9$.)",
        },
        {
          code: "MATH.LIN.O2.Q4",
          type: "numeric",
          role: "practice",
          difficulty: 3,
          stem: "Solve $7x - 4 = 3x + 12$.",
          answer: 4,
          tolerance: 0.001,
          unit: "",
          commonErrors: [
            { value: 1.6, misconception: "MATH.LIN.SIGN_MOVE" },
          ],
          hints: ["Subtract $3x$ from both sides.", "$4x - 4 = 12$, then add 4 to both sides."],
          solution: "$4x - 4 = 12$ → $4x = 16$ → $x = 4$. Check: $28 - 4 = 24$ and $12 + 12 = 24$ ✓",
        },
        {
          code: "MATH.LIN.O2.Q5",
          type: "mcq",
          role: "practice",
          difficulty: 3,
          stem: "Which is the correct expansion of $-2(x - 3)$?",
          options: [
            { label: "A", body: "$-2x + 6$", correct: true },
            { label: "B", body: "$-2x - 6$" },
            { label: "C", body: "$-2x - 3$", misconception: "MATH.LIN.BRACKET_PARTIAL" },
            { label: "D", body: "$2x + 6$" },
          ],
          hints: ["Multiply $-2$ by $x$, then $-2$ by $-3$.", "A negative times a negative is positive."],
          solution: "$-2 × x = -2x$ and $-2 × -3 = +6$, so $-2(x - 3) = -2x + 6$.",
        },
        {
          code: "MATH.LIN.O2.V1",
          type: "numeric",
          role: "verification",
          difficulty: 4,
          stem: "Solve $3(x + 2) = x + 14$.",
          answer: 4,
          tolerance: 0.001,
          unit: "",
          commonErrors: [
            { value: 6, misconception: "MATH.LIN.BRACKET_PARTIAL" },
            { value: 2, misconception: "MATH.LIN.SIGN_MOVE" },
          ],
          hints: ["Expand the bracket fully.", "$3x + 6 = x + 14$, then subtract $x$ from both sides."],
          solution: "$3x + 6 = x + 14$ → $2x + 6 = 14$ → $2x = 8$ → $x = 4$. Check: $3(6) = 18$ and $4 + 14 = 18$ ✓",
        },
        {
          code: "MATH.LIN.O2.V2",
          type: "mcq",
          role: "verification",
          difficulty: 4,
          stem: "Farai solved $6x + 1 = 2x + 21$ and wrote $8x = 20$ on the next line. What went wrong?",
          options: [
            { label: "A", body: "He added $2x$ to the left instead of subtracting it, and did not subtract 1 correctly", correct: true },
            { label: "B", body: "Nothing — moving $2x$ across is allowed without changing its sign", misconception: "MATH.LIN.SIGN_MOVE" },
            { label: "C", body: "He should have divided by 6 first" },
            { label: "D", body: "He should have multiplied out a bracket" },
          ],
          hints: ["Subtract $2x$ from both sides. What do you get on the left?", "The correct next line is $4x + 1 = 21$, then $4x = 20$."],
          solution: "Subtracting $2x$ from both sides gives $4x + 1 = 21$, so $4x = 20$ and $x = 5$. Writing $8x$ means $2x$ was **added**: the sign was not changed.",
        },
      ],
    },

    /* ─────────────── Objective 3 — forming equations ─────────────── */
    {
      code: "MATH.LIN.O3",
      shortLabel: "Form and solve equations",
      statement:
        "Form a linear equation from a real situation, solve it and interpret the answer in context.",
      misconceptions: [
        {
          code: "MATH.LIN.REVERSED_RELATION",
          label: "Writes the relationship the wrong way round",
          description:
            "Translates phrases like '5 more than x' or 'twice as many as' the wrong way, e.g. writing 5x for '5 more than x' or putting the multiplier on the wrong quantity.",
        },
        {
          code: "MATH.LIN.ANSWERS_TOTAL",
          label: "Gives the total instead of the unknown",
          description:
            "Solves for the right number but answers with a total or intermediate value instead of the quantity the question asked for.",
        },
      ],
      chunks: [
        {
          code: "MATH.LIN.O3.EXPLAIN",
          kind: "explanation",
          title: "From words to an equation",
          body: `To solve a word problem:

- **Choose** a letter for the unknown and say what it means: "Let $x$ be the price of one exercise book."
- **Translate** each phrase:
  - "5 more than $x$" → $x + 5$
  - "3 times $x$" → $3x$
  - "$x$ shared among 4" → $\\frac{x}{4}$
- **Form** the equation from the total or the fact that two things are equal.
- **Solve**, then **answer the question asked**, with units, and check it makes sense.`,
        },
        {
          code: "MATH.LIN.O3.LOCAL",
          kind: "local_example",
          title: "Kombi fares to town",
          body: `A kombi to town costs \\$1 per passenger. A ZUPCO bus costs $x$ dollars per passenger. A family of 4 takes the bus and pays \\$2 less in total than they would for a kombi. Find the bus fare.

- Kombi total: $4 × 1 = 4$ dollars
- Bus total: $4x$ dollars, which is \\$2 less: $4x = 4 - 2$
- $4x = 2$, so $x = 0.5$

The bus fare is **\\$0.50** per passenger. Check: 4 × \\$0.50 = \\$2, which is \\$2 less than \\$4 ✓`,
        },
        {
          code: "MATH.LIN.O3.ALT",
          kind: "alt_explanation",
          title: "Test the sentence with a number",
          body: `Not sure which way round to write it? **Try a real number.**

"Chipo has 5 more marbles than Tino." If Tino has 10, Chipo has 15 — that's $10 + 5$, not $5 × 10$. So with Tino $= x$, Chipo $= x + 5$.

"Chipo has twice as many as Tino." If Tino has 10, Chipo has 20. So Chipo $= 2x$ — the 2 goes with the person who has **more**.

Make up an easy number, check your expression gives the right result, then use $x$.`,
        },
        {
          code: "MATH.LIN.O3.SUMMARY",
          kind: "summary",
          title: "Quick recap",
          body: `- **Define** your letter in words.
- **Translate** phrases carefully; test them with a real number.
- **Solve**, then **re-read** the question: answer exactly what was asked.
- **Check** the answer makes sense in the story.`,
        },
        {
          code: "MATH.LIN.O3.REM.REVERSED_RELATION",
          kind: "remediation",
          misconception: "MATH.LIN.REVERSED_RELATION",
          title: "\"More than\" adds, \"times\" multiplies",
          body: `Phrases are easy to flip. Use a real number to test:

- "5 more than $x$": if $x = 3$, the answer is 8 → $x + 5$ ✓ (not $5x$, which gives 15)
- "3 less than $x$": if $x = 10$, the answer is 7 → $x - 3$ ✓ (not $3 - x$)
- "Rufaro earns twice as much as Nyasha": if Nyasha earns \\$100, Rufaro earns \\$200 → Rufaro $= 2 ×$ Nyasha.

Always ask: **who has more?** The multiplier or the addition belongs to that person's expression.`,
        },
        {
          code: "MATH.LIN.O3.REM.ANSWERS_TOTAL",
          kind: "remediation",
          misconception: "MATH.LIN.ANSWERS_TOTAL",
          title: "Answer the question that was asked",
          body: `Solving the equation is not the end. Go back and **re-read the last sentence** of the question.

If the question asks for the cost of **one** book and you found $4x = 12$, the answer is $x = 3$ — not 12, which is the cost of all four.

A good habit: before you start, underline what the question asks for and write "Let $x$ = …" with exactly that thing. Then your final $x$ is the answer.`,
        },
      ],
      questions: [
        {
          code: "MATH.LIN.O3.Q1",
          type: "mcq",
          role: "diagnostic",
          difficulty: 2,
          stem: "Tino has $x$ mangoes. Chipo has 5 more mangoes than Tino. Which expression gives the number of mangoes Chipo has?",
          options: [
            { label: "A", body: "$x + 5$", correct: true },
            { label: "B", body: "$5x$", misconception: "MATH.LIN.REVERSED_RELATION" },
            { label: "C", body: "$x - 5$", misconception: "MATH.LIN.REVERSED_RELATION" },
            { label: "D", body: "$5 - x$" },
          ],
          hints: ["Try a number: if Tino has 10 mangoes, how many does Chipo have?", "'More than' means add."],
          solution: "If Tino has 10, Chipo has 15 = 10 + 5. So Chipo has $x + 5$ mangoes.",
        },
        {
          code: "MATH.LIN.O3.Q2",
          type: "numeric",
          role: "diagnostic",
          difficulty: 3,
          stem: "Four exercise books and a \\$2 pen cost \\$14 altogether. Each book costs the same. How many dollars does **one** exercise book cost?",
          answer: 3,
          tolerance: 0.001,
          unit: "dollars",
          commonErrors: [
            { value: 12, misconception: "MATH.LIN.ANSWERS_TOTAL" },
          ],
          hints: ["Let $x$ be the cost of one book. Write an equation for the total.", "$4x + 2 = 14$."],
          solution: "$4x + 2 = 14$ → $4x = 12$ → $x = 3$. One book costs **\\$3**. (12 is the cost of all four books.)",
        },
        {
          code: "MATH.LIN.O3.Q3",
          type: "mcq",
          role: "practice",
          difficulty: 2,
          stem: "Rufaro earns twice as much as Nyasha. Together they earn \\$360. Let Nyasha earn $x$ dollars. Which equation is correct?",
          options: [
            { label: "A", body: "$x + 2x = 360$", correct: true },
            { label: "B", body: "$2x = 360$" },
            { label: "C", body: "$x + \\frac{x}{2} = 360$", misconception: "MATH.LIN.REVERSED_RELATION" },
            { label: "D", body: "$x + 2 = 360$", misconception: "MATH.LIN.REVERSED_RELATION" },
          ],
          hints: ["Nyasha earns $x$. Write Rufaro's amount in terms of $x$.", "'Together' means add both amounts."],
          solution: "Rufaro earns $2x$. Together: $x + 2x = 360$, so $3x = 360$ and Nyasha earns \\$120, Rufaro \\$240.",
        },
        {
          code: "MATH.LIN.O3.Q4",
          type: "numeric",
          role: "practice",
          difficulty: 3,
          stem: "A bag of maize meal costs $x$ dollars. Mrs Moyo buys 3 bags and pays with a \\$50 note. She gets \\$5 change. How many dollars does one bag cost?",
          answer: 15,
          tolerance: 0.001,
          unit: "dollars",
          commonErrors: [
            { value: 45, misconception: "MATH.LIN.ANSWERS_TOTAL" },
            { value: 55 / 3, misconception: "MATH.LIN.REVERSED_RELATION" },
          ],
          hints: ["What did she actually spend? \\$50 minus the change.", "$3x = 45$."],
          solution: "She spent $50 - 5 = 45$, so $3x = 45$ and $x = 15$: one bag costs **\\$15**.",
        },
        {
          code: "MATH.LIN.O3.Q5",
          type: "numeric",
          role: "practice",
          difficulty: 3,
          stem: "The perimeter of a rectangular garden is 40 m. Its length is 4 m more than its width. What is the width, in metres?",
          answer: 8,
          tolerance: 0.001,
          unit: "m",
          commonErrors: [
            { value: 12, misconception: "MATH.LIN.ANSWERS_TOTAL" },
          ],
          hints: ["Let the width be $x$. The length is $x + 4$.", "Perimeter $= 2(\\text{length} + \\text{width})$: $2(x + 4 + x) = 40$."],
          solution: "$2(2x + 4) = 40$ → $2x + 4 = 20$ → $2x = 16$ → $x = 8$. Width **8 m** (length 12 m). Check: $2(12 + 8) = 40$ ✓",
        },
        {
          code: "MATH.LIN.O3.V1",
          type: "numeric",
          role: "verification",
          difficulty: 4,
          stem: "Tatenda is 3 times as old as his sister. In 5 years' time, the sum of their ages will be 30. How old is his sister now?",
          answer: 5,
          tolerance: 0.001,
          unit: "years",
          commonErrors: [
            { value: 15, misconception: "MATH.LIN.ANSWERS_TOTAL" },
            { value: 10, misconception: "MATH.LIN.ANSWERS_TOTAL" },
          ],
          hints: ["Let the sister be $x$ now. Tatenda is $3x$. Add 5 to each age.", "$(x + 5) + (3x + 5) = 30$."],
          solution: "$4x + 10 = 30$ → $4x = 20$ → $x = 5$. The sister is **5** now (Tatenda is 15). In 5 years: 10 + 20 = 30 ✓",
        },
        {
          code: "MATH.LIN.O3.V2",
          type: "mcq",
          role: "verification",
          difficulty: 4,
          stem: "A school trip costs \\$8 per learner plus \\$40 for the bus. The total cost is \\$240. Which equation, and answer for the number of learners, is correct?",
          options: [
            { label: "A", body: "$8n + 40 = 240$, so 25 learners", correct: true },
            { label: "B", body: "$40n + 8 = 240$, so 5.8 learners", misconception: "MATH.LIN.REVERSED_RELATION" },
            { label: "C", body: "$8n + 40 = 240$, so 200 learners", misconception: "MATH.LIN.ANSWERS_TOTAL" },
            { label: "D", body: "$8n = 240 + 40$, so 35 learners" },
          ],
          hints: ["The \\$8 is paid by each learner; the \\$40 is paid once.", "Solve $8n = 200$."],
          solution: "$8n + 40 = 240$ → $8n = 200$ → $n = 25$ learners. (200 is the learners' share of the cost, not the number of learners.)",
        },
      ],
    },
  ],
};
