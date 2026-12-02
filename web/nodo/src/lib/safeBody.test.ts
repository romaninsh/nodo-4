import { describe, expect, it } from "vitest";
import { purify, safeBody, safeHref, safeSrc } from "./chatter";

// The one allowlist sanitiser every stored-HTML render goes through (PR #25 security fix).
const links = (html: string) => {
  const d = new DOMParser().parseFromString(`<div>${safeBody(html)}</div>`, "text/html");
  return [...d.querySelectorAll("[href],[src]")].map((e) => e.getAttribute("href") ?? e.getAttribute("src"));
};

describe("safeBody: an allowlist", () => {
  it.each([
    ["tab inside javascript:", '<a href="java\tscript:alert(1)">x</a>'],
    ["newline inside javascript:", '<a href="java\nscript:alert(1)">x</a>'],
    ["NUL inside javascript:", '<a href="java\u0000script:alert(1)">x</a>'],
    ["leading spaces and mixed case", '<a href="  JaVaScRiPt:alert(1)">x</a>'],
    ["an entity-encoded javascript:", '<a href="&#x6A;avascript:alert(1)">x</a>'],
    ["a decimal entity with a colon entity", '<a href="&#106;avascript&#58;alert(1)">x</a>'],
    ["vbscript:", '<a href="vbscript:msgbox(1)">x</a>'],
    ["data:text/html on a link", '<a href="data:text/html,<script>alert(1)</script>">x</a>'],
    ["data:text/html on an image", '<img src="data:text/html;base64,PHNjcmlwdD5hbGVydCgxKTwvc2NyaXB0Pg==">'],
  ])("drops %s", (_name, html) => {
    expect(links(html)).toEqual([]);
  });

  it("drops svg, math, forms and every handler, whatever the case", () => {
    const out = safeBody(
      '<svg onload="alert(1)"><a xlink:href="javascript:alert(2)">s</a></svg>' +
        '<math><mi xlink:href="javascript:alert(3)">m</mi></math>' +
        '<form action="javascript:alert(4)"><button formaction="javascript:alert(5)">b</button></form>' +
        '<SCRIPT>alert(6)</SCRIPT><ScRiPt>alert(7)</ScRiPt>' +
        '<p ONCLICK="alert(8)" onmouseover="alert(9)">text</p><iframe src="https://evil.example"></iframe>' +
        '<p style="background:url(javascript:alert(10))">styled</p>',
    );
    expect(out).not.toMatch(/<svg|<math|<form|<button|<script|<iframe|onload|onclick|onmouseover|formaction|xlink|javascript|alert\((\d)\)<\/script/i);
    expect(out).toContain("text");
    expect(out).toContain("styled");
    expect(out).not.toContain("url(");
  });

  it("keeps Odoo's checklists, styled spans, tables, data-oe attributes and safe links", () => {
    const html =
      '<ul class="o_checklist"><li class="o_checked">Paint</li><li>Floor</li></ul>' +
      '<p data-oe-version="2.0"><span style="color: rgb(255, 0, 0); font-weight: bold;">Red</span> <font style="font-size: 18px">big</font></p>' +
      '<table class="table table-bordered"><tbody><tr><td colspan="2">cell</td></tr></tbody></table>' +
      '<a href="https://example.com/">web</a> <a href="mailto:a@b.c">mail</a> <a href="tel:+123">tel</a> <a href="/odoo/project/1">rel</a>' +
      '<img src="data:image/png;base64,iVBORw0KGgo=" alt="dot"><img src="https://example.com/x.png">';
    const out = safeBody(html);
    expect(out).toContain('class="o_checklist"');
    expect(out).toContain('class="o_checked"');
    expect(out).toContain('style="color: rgb(255, 0, 0); font-weight: bold"');
    expect(out).toContain('data-oe-version="2.0"');
    expect(out).toContain('colspan="2"');
    expect(links(html)).toEqual(["https://example.com/", "mailto:a@b.c", "tel:+123", "/odoo/project/1", "data:image/png;base64,iVBORw0KGgo=", "https://example.com/x.png"]);
  });

  it("still turns Odoo's partner links into mention chips and spells out compact tracking", () => {
    const out = safeBody('<p>Hi <a href="/odoo/res.partner/6" class="o_mail_redirect" data-oe-id="6" data-oe-model="res.partner">@Marc Demo</a></p><p>Old<b>New</b><i>Name</i></p>');
    expect(out).toContain('<span class="mention-chip">@Marc Demo</span>');
    expect(out).toContain("Old → <b>New</b> <i>(Name)</i>");
  });

  it("keeps no styles or classes that could lay anything over the app", () => {
    const out = safeBody(
      '<div style="position: fixed; inset: 0; top: 0; left: 0; z-index: 9999; transform: scale(9); float: left; opacity: 0; pointer-events: none; cursor: pointer; content: \'x\'; width: 99999px; margin-top: -500px">cover</div>' +
        '<div class="fixed inset-0 z-50 bg-background">app classes</div>' +
        '<span style="display: fixed; position:absolute;color:red">red</span>',
    );
    expect(out).not.toMatch(/position|inset|z-index|transform|float|opacity|pointer-events|cursor|content|99999|-500px/);
    expect(out).not.toMatch(/fixed|z-50|bg-background/);
    expect(out).toContain('<span style="color: red">red</span>');
    expect(out).toContain("<div>app classes</div>");
  });

  it("keeps Odoo's mail template and editor styles and classes", () => {
    const out = safeBody(
      '<table style="min-width:590px; background-color:white; padding:0px 8px 0px 8px; border-collapse:separate" class="table table-bordered"><tr><td style="vertical-align:baseline; height:20px">x</td></tr></table>' +
        '<p class="o_mail_activity_title mb-1"><span class="oi oi-fw oi-filled me-1" data-icon="phone"></span><span class="text-o-color-2 fst-italic">note</span></p>' +
        '<div style="padding-top:10px; margin-left:8px; border-radius:3px; background-color:#E7E9ED; font-family:Verdana, Arial,sans-serif; text-decoration: underline">tpl</div>',
    );
    expect(out).toContain('style="min-width: 590px; background-color: white; padding: 0px 8px 0px 8px; border-collapse: separate"');
    expect(out).toContain('class="table table-bordered"');
    expect(out).toContain('style="vertical-align: baseline; height: 20px"');
    expect(out).toContain('class="o_mail_activity_title mb-1"');
    expect(out).toContain('class="text-o-color-2 fst-italic"');
    expect(out).toContain("font-family: Verdana, Arial,sans-serif");
    expect(out).toContain("text-decoration: underline");
  });

  it("checks schemes the way browsers read them", () => {
    expect(safeHref("java\tscript:x")).toBe(false);
    expect(safeHref("https://x")).toBe(true);
    expect(safeHref("#message-1")).toBe(true);
    expect(safeSrc("data:image/gif;base64,R0lGOD")).toBe(true);
    expect(safeSrc("data:image/svg+xml,<svg onload=alert(1)>")).toBe(false);
    expect(purify("<p>a</p>")).toBe("<p>a</p>");
  });
});
