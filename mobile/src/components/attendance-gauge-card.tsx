import { useMemo, useState } from "react";
import { Text, View } from "react-native";

import { rateOf } from "@classpulse/shared";

import { ArcMeter } from "@/components/arc-meter";
import { Card, LoadingState, Segment, SectionTitle } from "@/components/ui";

type GaugeMode = "students" | "teachers";

/**
 * Dashboard hero gauge (principal/VP, web parity): today's attendance rate
 * as an arc, flipped between Students and Teachers via pill segments.
 * Students = aggregated day-summary; Teachers = today's teacher-attendance
 * records (rateOf — late counts as present per school policy).
 */
export function AttendanceGaugeCard({
  mode,
  onModeChange,
  studentTotals,
  teacherTotals,
  teacherCount,
  isLoading,
}: {
  mode: GaugeMode;
  onModeChange: (mode: GaugeMode) => void;
  /** Aggregated present/late/absent across today's submitted classes. */
  studentTotals: { present: number; late: number; absent: number };
  /** Tallied teacher_attendance records for today. */
  teacherTotals: { present: number; late: number; absent: number };
  /** Teachers on today's roster (records may be partial). */
  teacherCount: number;
  isLoading: boolean;
}) {
  const totals = mode === "students" ? studentTotals : teacherTotals;
  const rate = rateOf(totals);

  const subline = useMemo(() => {
    if (isLoading) return null;
    if (mode === "students") {
      const records = studentTotals.present + studentTotals.late + studentTotals.absent;
      if (records === 0) return "No classes submitted yet today.";
      return `${studentTotals.present} present · ${studentTotals.late} late · ${studentTotals.absent} absent`;
    }
    const records = teacherTotals.present + teacherTotals.late + teacherTotals.absent;
    if (records === 0) return "Teacher attendance not submitted yet today.";
    const present = teacherTotals.present + teacherTotals.late;
    return `${present} of ${teacherCount || records} teachers present`;
  }, [mode, studentTotals, teacherTotals, teacherCount, isLoading]);

  return (
    <Card>
      <SectionTitle>Attendance today</SectionTitle>
      {isLoading ? (
        <LoadingState label="Loading attendance…" />
      ) : (
        <>
          <ArcMeter
            value={rate === null ? null : rate * 100}
            label={mode === "students" ? "Students" : "Teachers"}
          />
          <View className="flex-row justify-center gap-2">
            <Segment
              label="Students"
              active={mode === "students"}
              onPress={() => onModeChange("students")}
              accessibilityLabel="Show students attendance"
            />
            <Segment
              label="Teachers"
              active={mode === "teachers"}
              onPress={() => onModeChange("teachers")}
              accessibilityLabel="Show teachers attendance"
            />
          </View>
          <Text className="text-center text-xs text-slate-500 dark:text-slate-400">{subline}</Text>
        </>
      )}
    </Card>
  );
}
