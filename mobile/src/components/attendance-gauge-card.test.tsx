import { render, screen, userEvent } from "@testing-library/react-native";
import { useState } from "react";

import { AttendanceGaugeCard } from "./attendance-gauge-card";

function Harness({
  studentTotals,
  teacherTotals,
  teacherCount,
  classesPending = 0,
  teacherPending = false,
}: {
  studentTotals: { present: number; late: number; absent: number };
  teacherTotals: { present: number; late: number; absent: number };
  teacherCount: number;
  classesPending?: number;
  teacherPending?: boolean;
}) {
  const [mode, setMode] = useState<"students" | "teachers">("students");
  return (
    <AttendanceGaugeCard
      mode={mode}
      onModeChange={setMode}
      studentTotals={studentTotals}
      teacherTotals={teacherTotals}
      teacherCount={teacherCount}
      classesPending={classesPending}
      teacherPending={teacherPending}
      isLoading={false}
    />
  );
}

const students = { present: 7, late: 1, absent: 2 };
const teachers = { present: 1, late: 1, absent: 0 };

describe("AttendanceGaugeCard (dashboard hero gauge)", () => {
  it("defaults to the students rate with the P/L/A subline", async () => {
    const view = await render(
      <Harness studentTotals={students} teacherTotals={teachers} teacherCount={2} />,
    );
    // (7+1)/(7+1+2) = 80%
    expect(view.getByText("80%")).toBeTruthy();
    expect(view.getByText("7 present · 1 late · 2 absent")).toBeTruthy();
    expect(view.getAllByText("Students").length).toBeGreaterThanOrEqual(1); // arc label + pill
  });

  it("flips to the teachers rate and subline via the pills", async () => {
    const user = userEvent.setup();
    const view = await render(
      <Harness studentTotals={students} teacherTotals={teachers} teacherCount={2} />,
    );
    await user.press(view.getByLabelText("Show teachers attendance"));
    // (1+1)/2 = 100%
    expect(view.getByText("100%")).toBeTruthy();
    expect(view.getByText("2 of 2 teachers present")).toBeTruthy();
  });

  it("renders an em dash and the honest empty state when nothing is submitted", async () => {
    const user = userEvent.setup();
    const view = await render(
      <Harness studentTotals={{ present: 0, late: 0, absent: 0 }} teacherTotals={teachers} teacherCount={2} />,
    );
    expect(view.getByText("—")).toBeTruthy();
    expect(view.getByText(/No classes submitted yet today/i)).toBeTruthy();
    await user.press(view.getByLabelText("Show teachers attendance"));
    expect(view.getByText(/2 of 2 teachers present/i)).toBeTruthy();
  });

  it("exposes selected state on the active pill", async () => {
    const view = await render(
      <Harness studentTotals={students} teacherTotals={teachers} teacherCount={2} />,
    );
    const studentsPill = view.getByLabelText("Show students attendance");
    expect(studentsPill.props.accessibilityState).toMatchObject({ selected: true });
  });

  it("shows the all-submitted chip when nothing is pending", async () => {
    const view = await render(
      <Harness studentTotals={students} teacherTotals={teachers} teacherCount={2} />,
    );
    expect(view.getByText("All submitted")).toBeTruthy();
  });

  it("combines pending classes and teacher attendance into one chip", async () => {
    const view = await render(
      <Harness
        studentTotals={students}
        teacherTotals={teachers}
        teacherCount={2}
        classesPending={3}
        teacherPending
      />
    );
    expect(view.getByText("3 classes + teachers pending")).toBeTruthy();
  });

  it("word-singularizes one pending class and reports teacher-only separately", async () => {
    const onlyClasses = await render(
      <Harness studentTotals={students} teacherTotals={teachers} teacherCount={2} classesPending={1} />,
    );
    expect(onlyClasses.getByText("1 class pending")).toBeTruthy();

    const onlyTeachers = await render(
      <Harness studentTotals={students} teacherTotals={teachers} teacherCount={2} teacherPending />,
    );
    expect(onlyTeachers.getByText("Teacher attendance pending")).toBeTruthy();
  });
});
