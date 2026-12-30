import { fireEvent, render, waitFor } from "@testing-library/react-native";
import type { ReactElement, ReactNode } from "react";
import { notifyManager, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { SafeAreaProvider } from "react-native-safe-area-context";

// #73: the principal imports a roster CSV entirely on mobile — pick file,
// shared parse + buildImportPlan preview, commit through the same
// classes → students → enrollments inserts web uses, result summary.

// Real-query tests need synchronous notifications (see schools.test.tsx).
notifyManager.setScheduler((callback) => callback());

const SCHOOL_ID = "ee1f0ebb-8cef-4c70-a5dc-95fd899fa802";
const YEAR_ID = "yyyy1111-1111-1111-1111-111111111111";

const CSV = "class,name\nGrade 5 - A,New Kid\nGrade 5 - B,Another Kid\n";

jest.mock("expo-router", () => ({
  useLocalSearchParams: () => ({ schoolId: SCHOOL_ID }),
  useRouter: () => ({ push: jest.fn(), replace: jest.fn(), back: jest.fn() }),
}));

jest.mock("@/lib/api", () => ({
  useClasses: () => ({
    data: [{ id: "c-existing", school_id: SCHOOL_ID, academic_year_id: YEAR_ID, name: "Grade 4 - A", archived_at: null, created_at: "", updated_at: "" }],
    isLoading: false,
    error: null,
  }),
  useStudents: () => ({ data: [], isLoading: false, error: null }),
  useEnrollments: () => ({ data: [], isLoading: false, error: null }),
  useCurrentYear: () => ({ data: { id: YEAR_ID }, isLoading: false, error: null }),
}));

jest.mock("expo-document-picker", () => ({
  getDocumentAsync: jest.fn().mockResolvedValue({
    canceled: false,
    assets: [{ uri: "file:///cache/students.csv", name: "students.csv", mimeType: "text/csv" }],
  }),
}));

jest.mock("expo-file-system", () => ({
  Paths: { cache: "/cache" },
  File: class MockFile {
    uri = "file:///mock";
    constructor(_a?: unknown, _b?: unknown) {}
    async text() {
      return CSV;
    }
    async write() {}
  },
}));

jest.mock("expo-sharing", () => ({
  isAvailableAsync: jest.fn().mockResolvedValue(true),
  shareAsync: jest.fn().mockResolvedValue(undefined),
}));

// PostgREST-style insert mock: records calls; .select() resolves created rows.
const mockInsertCalls: Array<[string, Array<Record<string, unknown>>]> = [];

jest.mock("@/lib/supabase", () => ({
  getSupabaseClient: () => ({
    from: (table: string) => ({
      insert: (rows: Array<Record<string, unknown>>) => {
        mockInsertCalls.push([table, rows]);
        const result =
          table === "classes"
            ? { data: rows.map((r, i) => ({ id: `c-created-${i}`, name: r.name })), error: null }
            : table === "students"
              ? { data: rows.map((r, i) => ({ id: `s-created-${i}`, full_name: r.full_name })), error: null }
              : { error: null };
        const promise = Promise.resolve(result);
        const builder: { select: () => typeof promise; then?: unknown; catch?: unknown } = {
          select: () => promise,
        };
        builder.then = promise.then.bind(promise);
        builder.catch = promise.catch.bind(promise);
        return builder;
      },
    }),
  }),
}));

import ImportStudentsScreen from "../../app/s/[schoolId]/import-students";
import { useSchoolStore } from "@/lib/school-store";

function renderScreen(ui: ReactElement) {
  const client = new QueryClient({
    defaultOptions: { mutations: { retry: false }, queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <SafeAreaProvider>{ui}</SafeAreaProvider>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  mockInsertCalls.length = 0;
  useSchoolStore.setState({
    active: {
      schoolId: SCHOOL_ID,
      schoolName: "Demo Valley School",
      role: "principal",
      timezone: "Asia/Karachi",
    },
  });
});

describe("ImportStudentsScreen (#73)", () => {
  it("picks a CSV, previews the shared dry-run plan, commits, and summarizes", async () => {
    const screen = await renderScreen(<ImportStudentsScreen />);

    // Upload step → pick the (mocked) CSV file.
    expect(screen.getByText("Import students")).toBeTruthy();
    fireEvent.press(screen.getByText("Choose CSV file…"));

    // Preview: shared buildImportPlan joined against the mocked live data.
    await waitFor(
      () => {
        expect(screen.getByText(/2 to import/)).toBeTruthy();
      },
      { timeout: 4000, interval: 50 },
    );
    expect(screen.getByText("New Kid")).toBeTruthy();
    expect(screen.getByText("Another Kid")).toBeTruthy();
    expect(screen.getAllByText("Create class + student")).toHaveLength(2);

    // Commit through the same 3-phase write path as web.
    fireEvent.press(screen.getByText("Import 2 rows"));

    await waitFor(
      () => {
        expect(screen.getByText("Import complete")).toBeTruthy();
      },
      { timeout: 4000, interval: 50 },
    );

    const classesCall = mockInsertCalls.find(([table]) => table === "classes");
    const studentsCall = mockInsertCalls.find(([table]) => table === "students");
    const enrollCall = mockInsertCalls.find(([table]) => table === "class_students");

    expect(classesCall?.[1]).toHaveLength(2); // Grade 5 - A and Grade 5 - B
    expect(classesCall?.[1].map((r) => r.name)).toEqual(["Grade 5 - A", "Grade 5 - B"]);
    expect(classesCall?.[1][0]).toMatchObject({ school_id: SCHOOL_ID, academic_year_id: YEAR_ID });
    expect(studentsCall?.[1].map((r) => r.full_name)).toEqual(["New Kid", "Another Kid"]);
    expect(enrollCall?.[1]).toHaveLength(2);
    expect(enrollCall?.[1][0]).toMatchObject({
      school_id: SCHOOL_ID,
      academic_year_id: YEAR_ID,
      class_id: "c-created-0",
      student_id: "s-created-0",
    });

    // Result summary tiles.
    expect(screen.getByText("Classes created")).toBeTruthy();
    expect(screen.getByText("Enrollments")).toBeTruthy();
  }, 15_000); // pick → preview → commit journey; CI runners outrun jest's 5s default

  it("shows the principal-only gate for other roles", async () => {
    useSchoolStore.setState({
      active: {
        schoolId: SCHOOL_ID,
        schoolName: "Demo Valley School",
        role: "teacher",
        timezone: "Asia/Karachi",
      },
    });
    const screen = await renderScreen(<ImportStudentsScreen />);

    expect(screen.getByText("Only principals can import students.")).toBeTruthy();
    expect(screen.queryByText("Choose CSV file…")).toBeNull();
  });
});
