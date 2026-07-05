export type CompetitiveExamType = "JEE" | "NEET" | "UPSC" | "Custom";

export interface CompetitiveSubjectPreset {
  subjectName: string;
  chapters: string[];
}

export interface CompetitiveExamPreset {
  label: string;
  description: string;
  subjects: CompetitiveSubjectPreset[];
}

export const COMPETITIVE_EXAM_PRESETS: Record<Exclude<CompetitiveExamType, "Custom">, CompetitiveExamPreset> = {
  JEE: {
    label: "JEE Main / Advanced",
    description: "PCM-focused roadmap with high-weightage problem-solving chapters.",
    subjects: [
      {
        subjectName: "Physics",
        chapters: [
          "Units and Dimensions",
          "Kinematics",
          "Laws of Motion",
          "Work, Energy and Power",
          "Rotational Motion",
          "Gravitation",
          "Thermodynamics",
          "Oscillations and Waves",
          "Electrostatics",
          "Current Electricity",
          "Magnetism and Matter",
          "Electromagnetic Induction",
          "Ray Optics",
          "Modern Physics",
        ],
      },
      {
        subjectName: "Chemistry",
        chapters: [
          "Mole Concept",
          "Atomic Structure",
          "Chemical Bonding",
          "Thermodynamics",
          "Chemical Equilibrium",
          "Redox Reactions",
          "Electrochemistry",
          "Solutions",
          "Coordination Compounds",
          "Organic Chemistry Basics",
          "Hydrocarbons",
          "Haloalkanes and Haloarenes",
          "Alcohols, Phenols and Ethers",
          "Biomolecules",
        ],
      },
      {
        subjectName: "Mathematics",
        chapters: [
          "Sets and Relations",
          "Quadratic Equations",
          "Sequences and Series",
          "Permutation and Combination",
          "Binomial Theorem",
          "Straight Lines",
          "Circle",
          "Functions",
          "Limits and Derivatives",
          "Application of Derivatives",
          "Integrals",
          "Differential Equations",
          "Matrices and Determinants",
          "Probability",
        ],
      },
    ],
  },
  NEET: {
    label: "NEET",
    description: "PCB exam mode with fast revision and NCERT-first topic structure.",
    subjects: [
      {
        subjectName: "Physics",
        chapters: [
          "Motion in One Dimension",
          "Laws of Motion",
          "Work, Energy and Power",
          "System of Particles and Rotation",
          "Thermal Properties of Matter",
          "Thermodynamics",
          "Electrostatics",
          "Current Electricity",
          "Moving Charges and Magnetism",
          "Ray Optics",
          "Dual Nature of Matter",
          "Atoms and Nuclei",
        ],
      },
      {
        subjectName: "Chemistry",
        chapters: [
          "Basic Concepts of Chemistry",
          "Structure of Atom",
          "Periodic Table",
          "Chemical Bonding",
          "Equilibrium",
          "p-Block Elements",
          "d- and f-Block Elements",
          "Coordination Compounds",
          "Hydrocarbons",
          "Aldehydes, Ketones and Carboxylic Acids",
          "Amines",
          "Biomolecules",
        ],
      },
      {
        subjectName: "Biology",
        chapters: [
          "The Living World",
          "Biological Classification",
          "Plant Kingdom",
          "Animal Kingdom",
          "Cell: Structure and Function",
          "Biomolecules",
          "Plant Physiology",
          "Human Physiology",
          "Reproduction in Organisms",
          "Genetics and Evolution",
          "Ecology",
          "Biotechnology",
          "Human Health and Disease",
        ],
      },
    ],
  },
  UPSC: {
    label: "UPSC CSE",
    description: "GS-oriented coverage with balanced static subjects and revision loops.",
    subjects: [
      {
        subjectName: "Polity",
        chapters: [
          "Historical Background of Constitution",
          "Preamble and Features",
          "Fundamental Rights",
          "Directive Principles",
          "Parliament",
          "President and Prime Minister",
          "Judiciary",
          "Federalism",
        ],
      },
      {
        subjectName: "History",
        chapters: [
          "Ancient India",
          "Medieval India",
          "Modern India",
          "Freedom Struggle",
          "Post-Independence Consolidation",
          "Art and Culture",
        ],
      },
      {
        subjectName: "Geography",
        chapters: [
          "Geomorphology",
          "Climatology",
          "Oceanography",
          "Indian Physical Geography",
          "Resources and Agriculture",
          "Human Geography",
        ],
      },
      {
        subjectName: "Economy",
        chapters: [
          "National Income",
          "Inflation and Monetary Policy",
          "Banking and Financial Markets",
          "Fiscal Policy and Budget",
          "Growth and Development",
          "External Sector",
        ],
      },
      {
        subjectName: "Environment",
        chapters: [
          "Ecosystem",
          "Biodiversity",
          "Climate Change",
          "Environmental Conventions",
          "Pollution and Conservation",
        ],
      },
      {
        subjectName: "Science & Tech",
        chapters: [
          "Space Technology",
          "Biotechnology",
          "ICT and Cybersecurity",
          "Defence Technology",
          "Emerging Technologies",
        ],
      },
      {
        subjectName: "Current Affairs",
        chapters: [
          "Government Schemes",
          "International Relations",
          "Reports and Indices",
          "Environment in News",
          "Science in News",
        ],
      },
    ],
  },
};

export function getCompetitiveExamPreset(examType: string) {
  if (examType === "JEE" || examType === "NEET" || examType === "UPSC") {
    return COMPETITIVE_EXAM_PRESETS[examType];
  }

  return null;
}

export function flattenCompetitiveSubjects(subjects: CompetitiveSubjectPreset[]) {
  return subjects.flatMap((subject) =>
    subject.chapters.map((chapter) => ({
      subjectName: subject.subjectName,
      chapterName: chapter,
    })),
  );
}