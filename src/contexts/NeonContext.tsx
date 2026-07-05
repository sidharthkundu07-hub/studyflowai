import { createContext, useContext, useState, useEffect, ReactNode } from "react";

export type NeonIntensity = "subtle" | "standard" | "vivid";

interface NeonContextType {
  intensity: NeonIntensity;
  setIntensity: (v: NeonIntensity) => void;
}

const NeonContext = createContext<NeonContextType | undefined>(undefined);

export const NeonProvider = ({ children }: { children: ReactNode }) => {
  const [intensity, setIntensityState] = useState<NeonIntensity>(() => {
    return (localStorage.getItem("neon-intensity") as NeonIntensity) || "standard";
  });

  const setIntensity = (v: NeonIntensity) => {
    setIntensityState(v);
    localStorage.setItem("neon-intensity", v);
  };

  useEffect(() => {
    document.documentElement.setAttribute("data-neon", intensity);
  }, [intensity]);

  return (
    <NeonContext.Provider value={{ intensity, setIntensity }}>
      {children}
    </NeonContext.Provider>
  );
};

export const useNeon = () => {
  const ctx = useContext(NeonContext);
  if (!ctx) throw new Error("useNeon must be used within NeonProvider");
  return ctx;
};
