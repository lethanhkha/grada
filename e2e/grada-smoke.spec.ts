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
