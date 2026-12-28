import { expect, test } from "@playwright/test";

test.describe("Grada — Visual QA & Security Smoke trên Production Build", () => {
  test("trang đăng nhập hiển thị chuẩn Editorial Paper trên Desktop & Mobile, không lỗi console", async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });

    const res = await page.goto("/login");
    expect(res?.status()).toBe(200);

    // Kiểm tra Security Headers cơ bản
    const headers = res?.headers() ?? {};
    expect(headers["x-content-type-options"]).toBe("nosniff");
    expect(headers["x-frame-options"]).toBe("DENY");

    // Kiểm tra nền kem Editorial Paper #FAF7F2 -> rgb(250, 247, 242)
    const bgColor = await page.evaluate(() => {
      return getComputedStyle(document.body).backgroundColor;
    });
    expect(bgColor).toBe("rgb(250, 247, 242)");

    // Kiểm tra wordmark và không tràn ngang
    await expect(page.getByText("Grada", { exact: true }).first()).toBeVisible();
    await expect(page.locator("form").getByRole("button", { name: "Đăng nhập" })).toBeVisible();

    const hasHorizontalOverflow = await page.evaluate(() => {
      return document.documentElement.scrollWidth > window.innerWidth;
    });
    expect(hasHorizontalOverflow).toBe(false);

    // Chuyển tab Đăng ký kiểm tra chọn vai trò Học sinh / Giảng viên
    await page.getByRole("button", { name: "Đăng ký" }).click();
    await expect(page.getByRole("button", { name: "Học sinh" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Giảng viên" })).toBeVisible();

    expect(consoleErrors).toEqual([]);
  });

  test("chặn truy cập API bảo vệ khi chưa đăng nhập (401 UNAUTHENTICATED)", async ({
    request,
  }) => {
    const endpoints = [
      "/api/v1/classes",
      "/api/v1/questions",
      "/api/v1/exams",
      "/api/v1/student/assignments",
      "/api/v1/admin/users",
    ];
    for (const ep of endpoints) {
      const res = await request.get(ep);
      expect(res.status()).toBe(401);
      const body = await res.json();
      expect(body.error.code).toBe("UNAUTHENTICATED");
    }
  });
});

const PUBLIC_PAGES = [
  {
    path: "/",
    heading: "Không gian thi cử & chấm bài chuẩn mực như trang giấy thật.",
  },
  {
    path: "/privacy",
    heading: "Chính sách Bảo mật & Xử lý Dữ liệu Cá nhân",
  },
  {
    path: "/terms",
    heading: "Điều khoản Sử dụng Dịch vụ",
  },
] as const;

test.describe("Grada — Trang công khai & chuyển giao diện Sáng/Tối", () => {
  for (const { path, heading } of PUBLIC_PAGES) {
    test(`trang ${path} trả 200, đủ nội dung, không lỗi console và không tràn ngang`, async ({
      page,
    }) => {
      const consoleErrors: string[] = [];
      page.on("console", (msg) => {
        if (msg.type() === "error") consoleErrors.push(msg.text());
      });

      const res = await page.goto(path);
      expect(res?.status()).toBe(200);

      await expect(page.getByRole("heading", { level: 1, name: heading })).toBeVisible();

      const hasHorizontalOverflow = await page.evaluate(() => {
        return document.documentElement.scrollWidth > window.innerWidth;
      });
      expect(hasHorizontalOverflow).toBe(false);

      expect(consoleErrors).toEqual([]);
    });
  }

  test("bật/tắt giao diện Sáng ↔ Tối cập nhật class html và nền Warm Night Paper", async ({
    page,
  }) => {
    await page.goto("/login");
    await page.waitForLoadState("networkidle");

    const toggle = page.locator('button[aria-label^="Giao diện:"]');
    await expect(toggle).toHaveCount(1);
    await expect(toggle).toHaveAttribute(
      "aria-label",
      "Giao diện: Theo thiết bị (bấm để đổi sang Sáng)"
    );

    const readThemeState = () =>
      page.evaluate(() => ({
        isDark: document.documentElement.classList.contains("dark"),
        bodyBg: getComputedStyle(document.body).backgroundColor,
        stored: window.localStorage.getItem("grada-theme"),
      }));

    // system -> light
    await toggle.click();
    await expect(toggle).toHaveAttribute(
      "aria-label",
      "Giao diện: Sáng (bấm để đổi sang Tối)"
    );
    await expect.poll(async () => (await readThemeState()).stored).toBe("light");
    expect((await readThemeState()).isDark).toBe(false);
    expect((await readThemeState()).bodyBg).toBe("rgb(250, 247, 242)");

    // light -> dark
    await toggle.click();
    await expect(toggle).toHaveAttribute(
      "aria-label",
      "Giao diện: Tối (bấm để đổi theo Thiết bị)"
    );
    await expect.poll(async () => (await readThemeState()).stored).toBe("dark");
    await expect.poll(async () => (await readThemeState()).isDark).toBe(true);
    expect((await readThemeState()).bodyBg).toBe("rgb(22, 21, 19)");

    // dark -> system (mặc định prefers-color-scheme: light)
    await toggle.click();
    await expect(toggle).toHaveAttribute(
      "aria-label",
      "Giao diện: Theo thiết bị (bấm để đổi sang Sáng)"
    );
    await expect.poll(async () => (await readThemeState()).stored).toBe("system");
    await expect.poll(async () => (await readThemeState()).isDark).toBe(false);
    expect((await readThemeState()).bodyBg).toBe("rgb(250, 247, 242)");
  });
});
