import type { SubjectDef, TopicDef } from "./types";
import { newtonsSecondLaw } from "./physics/newtons-second-law";

/** A topic that is on the roadmap but has no reviewed content yet. Shown honestly as "planned". */
function planned(
  code: string,
  slug: string,
  title: string,
  summary: string,
  formLevel: number,
  parentCode?: string,
  prerequisiteCodes: string[] = [],
): TopicDef {
  return {
    code,
    slug,
    title,
    summary,
    formLevel,
    parentCode,
    status: "planned",
    reviewStatus: "draft",
    prerequisiteCodes,
    objectives: [],
  };
}

export const catalog: SubjectDef[] = [
  {
    code: "PHYS",
    slug: "physics",
    name: "Physics",
    description: "Explore concepts, master problems.",
    curriculumVersion: "2026.1-pilot",
    topics: [
      planned("PHYS.FM", "forces-and-motion", "Forces and motion", "How forces change the way objects move.", 3),
      planned(
        "PHYS.FM.KINEMATICS",
        "speed-velocity-acceleration",
        "Speed, velocity and acceleration",
        "Describing motion with distance, time, velocity and acceleration.",
        3,
        "PHYS.FM",
      ),
      planned(
        "PHYS.FM.N1L",
        "newtons-first-law",
        "Newton's First Law",
        "Balanced forces, inertia and constant velocity.",
        3,
        "PHYS.FM",
        ["PHYS.FM.KINEMATICS"],
      ),
      newtonsSecondLaw,
      planned(
        "PHYS.FM.MOMENTUM",
        "momentum",
        "Momentum",
        "Momentum, impulse and conservation of momentum.",
        4,
        "PHYS.FM",
        ["PHYS.FM.N2L"],
      ),
    ],
  },
  {
    code: "MATH",
    slug: "mathematics",
    name: "Mathematics",
    description: "Build skills, solve confidently.",
    curriculumVersion: "2026.1-pilot",
    topics: [
      planned("MATH.ALG", "algebra", "Algebra", "Expressions, equations and formulae.", 3),
      planned(
        "MATH.ALG.LINEAR",
        "linear-equations",
        "Linear equations",
        "Solving equations in one unknown.",
        3,
        "MATH.ALG",
      ),
      planned(
        "MATH.ALG.FORMULAE",
        "changing-the-subject",
        "Changing the subject of a formula",
        "Rearranging formulae such as v = u + at.",
        3,
        "MATH.ALG",
        ["MATH.ALG.LINEAR"],
      ),
      planned(
        "MATH.ALG.SIMULT",
        "simultaneous-equations",
        "Simultaneous equations",
        "Solving two equations in two unknowns.",
        4,
        "MATH.ALG",
        ["MATH.ALG.LINEAR"],
      ),
    ],
  },
];
