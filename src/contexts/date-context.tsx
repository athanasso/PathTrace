import React, { createContext, useCallback, useContext, useState } from 'react';

interface DateContextType {
  selectedDate: Date;
  setSelectedDate: (date: Date) => void;
  goToday: () => void;
  goPrevDay: () => void;
  goNextDay: () => void;
}

const DateContext = createContext<DateContextType>({
  selectedDate: new Date(),
  setSelectedDate: () => {},
  goToday: () => {},
  goPrevDay: () => {},
  goNextDay: () => {},
});

export function DateProvider({ children }: { children: React.ReactNode }) {
  const [selectedDate, setSelectedDate] = useState(() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d;
  });

  const goToday = useCallback(() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    setSelectedDate(d);
  }, []);

  const goPrevDay = useCallback(() => {
    setSelectedDate((prev) => {
      const d = new Date(prev);
      d.setDate(d.getDate() - 1);
      return d;
    });
  }, []);

  const goNextDay = useCallback(() => {
    setSelectedDate((prev) => {
      const next = new Date(prev);
      next.setDate(next.getDate() + 1);
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      // Don't go past today
      return next > today ? prev : next;
    });
  }, []);

  return (
    <DateContext.Provider
      value={{ selectedDate, setSelectedDate, goToday, goPrevDay, goNextDay }}
    >
      {children}
    </DateContext.Provider>
  );
}

export function useDateContext() {
  return useContext(DateContext);
}
