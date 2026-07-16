import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  FlatList,
  Pressable,
  StyleSheet,
  View,
  useColorScheme,
  Modal,
} from 'react-native';
import { useSQLiteContext } from 'expo-sqlite';
import { Calendar } from 'react-native-calendars';
import { Ionicons } from '@expo/vector-icons';

import { ThemedText } from '@/components/themed-text';
import { Colors, Spacing } from '@/constants/theme';
import { getDaysWithData } from '@/services/database';
import { useDateContext } from '@/contexts/date-context';

const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTH_NAMES = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

interface DayItem {
  date: Date;
  label: string;
  dayName: string;
  month: string;
  hasData: boolean;
  isToday: boolean;
  isSelected: boolean;
}

export function DateStrip() {
  const scheme = useColorScheme();
  const colors = Colors[scheme === 'dark' ? 'dark' : 'light'];
  const db = useSQLiteContext();
  const { selectedDate, setSelectedDate } = useDateContext();
  const flatListRef = useRef<FlatList>(null);
  const [daysWithData, setDaysWithData] = useState<Set<string>>(new Set());

  const [showDatePicker, setShowDatePicker] = useState(false);

  // Load days that have data
  useEffect(() => {
    getDaysWithData(db).then((days) => {
      setDaysWithData(new Set(days));
    });
  }, [db]);

  // Generate 180 days centered around the selected date, capped at today
  const days = useMemo(() => {
    // Generate exactly 4 days ending at the selected date
    const items: DayItem[] = [];
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const centerDate = new Date(selectedDate);
    centerDate.setHours(0, 0, 0, 0);

    // Generate 5 days (i = 4 down to 0)
    for (let i = 4; i >= 0; i--) {
      const d = new Date(centerDate);
      d.setDate(d.getDate() - i);
      
      const dateStr = d.toISOString().split('T')[0];
      const isToday = d.getTime() === today.getTime();

      items.push({
        date: d,
        label: d.getDate().toString(),
        dayName: DAY_NAMES[d.getDay()],
        month: MONTH_NAMES[d.getMonth()],
        hasData: daysWithData.has(dateStr),
        isToday,
        isSelected: i === 0, // Since it ends at selectedDate, i=0 is the selected date
      });
    }
    return items;
  }, [daysWithData, selectedDate]);

  const { markedDates, minDateStr, maxDateStr } = useMemo(() => {
    const dates: Record<string, any> = {};
    const selectedStr = selectedDate.toISOString().split('T')[0];
    
    if (daysWithData.size === 0) {
      return { markedDates: { [selectedStr]: { selected: true, selectedColor: colors.primary } }, minDateStr: undefined, maxDateStr: undefined };
    }

    let minT = Infinity;
    let maxT = -Infinity;
    
    for (const d of daysWithData) {
      const t = new Date(d).getTime();
      if (t < minT) minT = t;
      if (t > maxT) maxT = t;
    }

    const minD = new Date(minT);
    const maxD = new Date(maxT);
    
    const curr = new Date(minD);
    while (curr <= maxD) {
      const dateStr = curr.toISOString().split('T')[0];
      if (!daysWithData.has(dateStr)) {
        dates[dateStr] = { disabled: true, disableTouchEvent: true };
      } else {
        dates[dateStr] = { marked: true, dotColor: colors.primary };
      }
      curr.setDate(curr.getDate() + 1);
    }
    
    if (dates[selectedStr]) {
      dates[selectedStr] = { ...dates[selectedStr], selected: true, selectedColor: colors.primary, disableTouchEvent: false };
    } else {
      dates[selectedStr] = { selected: true, selectedColor: colors.primary, disableTouchEvent: false };
    }

    return {
      markedDates: dates,
      minDateStr: minD.toISOString().split('T')[0],
      maxDateStr: maxD.toISOString().split('T')[0],
    };
  }, [daysWithData, selectedDate, colors.primary]);

  const handleSelect = useCallback(
    (item: DayItem) => {
      setSelectedDate(item.date);
    },
    [setSelectedDate]
  );

  const renderItem = useCallback(
    ({ item }: { item: DayItem }) => (
      <Pressable
        onPress={() => handleSelect(item)}
        style={[
          styles.dayItem,
          {
            backgroundColor: item.isSelected
              ? colors.primary
              : item.isToday
                ? colors.backgroundElement
                : 'transparent',
            borderColor: item.isToday 
              ? (item.isSelected ? colors.text : colors.primary)
              : 'transparent',
          },
        ]}
      >
        <ThemedText
          style={[
            styles.dayName,
            { color: item.isSelected ? '#fff' : colors.textSecondary },
          ]}
        >
          {item.isToday ? 'Today' : item.dayName}
        </ThemedText>
        <ThemedText
          style={[
            styles.dayLabel,
            {
              color: item.isSelected ? '#fff' : colors.text,
              fontWeight: item.isToday ? '800' : '600',
            },
          ]}
        >
          {item.label}
        </ThemedText>
        <ThemedText
          style={[
            styles.monthLabel,
            { color: item.isSelected ? 'rgba(255,255,255,0.7)' : colors.textSecondary },
          ]}
        >
          {item.month}
        </ThemedText>
        {item.hasData && (
          <View
            style={[
              styles.dataDot,
              { backgroundColor: item.isSelected ? '#fff' : colors.primary },
            ]}
          />
        )}
      </Pressable>
    ),
    [handleSelect, colors]
  );

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <Pressable 
        onPress={() => setShowDatePicker(true)} 
        style={({ pressed }) => [
          styles.calendarButton, 
          { 
            backgroundColor: colors.primaryLight,
            borderColor: 'transparent',
            opacity: pressed ? 0.7 : 1,
            shadowColor: colors.primary,
            shadowOffset: { width: 0, height: 4 },
            shadowOpacity: 0.15,
            shadowRadius: 8,
            elevation: 2,
          }
        ]}
      >
        <Ionicons name="calendar" size={24} color={colors.primary} />
      </Pressable>
      
      <FlatList
        ref={flatListRef}
        data={days}
        renderItem={renderItem}
        keyExtractor={(item) => item.date.toISOString()}
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.listContent}
        onScrollToIndexFailed={() => {}}
      />

      <Modal
        visible={showDatePicker}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setShowDatePicker(false)}
      >
        <Pressable 
          style={styles.modalOverlay} 
          onPress={() => setShowDatePicker(false)}
        >
          <View 
            style={[styles.calendarContainer, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}
            onStartShouldSetResponder={() => true}
            onTouchEnd={(e) => e.stopPropagation()}
          >
            <Calendar
              current={selectedDate.toISOString().split('T')[0]}
              minDate={minDateStr}
              maxDate={maxDateStr}
              markedDates={markedDates}
              theme={{
                calendarBackground: colors.card,
                textSectionTitleColor: colors.textSecondary,
                dayTextColor: colors.text,
                todayTextColor: colors.primary,
                selectedDayTextColor: '#ffffff',
                monthTextColor: colors.text,
                selectedDayBackgroundColor: colors.primary,
                arrowColor: colors.primary,
                textDisabledColor: colors.textSecondary + '50',
              }}
              onDayPress={(day: any) => {
                setShowDatePicker(false);
                // day.dateString is YYYY-MM-DD. Append time to parse correctly in local timezone
                setSelectedDate(new Date(day.dateString + 'T00:00:00'));
              }}
            />
          </View>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingVertical: Spacing.two,
    flexDirection: 'row',
    alignItems: 'center',
  },
  calendarButton: {
    width: 52,
    height: 60,
    marginLeft: Spacing.three,
    borderRadius: 14,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  calendarContainer: {
    width: '90%',
    maxWidth: 400,
    borderRadius: 16,
    borderWidth: 1,
    overflow: 'hidden',
    padding: Spacing.two,
  },
  listContent: {
    paddingHorizontal: Spacing.three,
    gap: Spacing.one,
  },
  dayItem: {
    width: 52,
    paddingVertical: Spacing.two,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    borderWidth: 1.5,
  },
  dayName: {
    fontSize: 10,
    fontWeight: '500',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  dayLabel: {
    fontSize: 18,
    fontWeight: '600',
  },
  monthLabel: {
    fontSize: 10,
    fontWeight: '500',
  },
  dataDot: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
    marginTop: 2,
  },
});
