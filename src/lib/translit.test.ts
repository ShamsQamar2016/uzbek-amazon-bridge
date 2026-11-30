import { test } from "node:test";
import assert from "node:assert/strict";
import { cyrlToLatn } from "./translit.ts";

test("кирилл → лотин", () => {
  const cases: [string, string][] = [
    ["Ўзбекистон", "Oʻzbekiston"],
    ["Тошкент", "Toshkent"],
    ["Марғилон", "Margʻilon"],
    ["Ер юзи", "Yer yuzi"],
    ["Шаҳар", "Shahar"],
    ["АҚШга етказиш", "AQShga yetkazish"],
    ["Amazon'га жойлаш", "Amazon'ga joylash"],
    ["маъно", "maʼno"],
    ["Чиқиш", "Chiqish"],
    ["Нарх калькулятори", "Narx kalkulyatori"],
    ["Сўзана ва гилам", "Soʻzana va gilam"],
    ["цемент", "sement"],
    ["АҚШ", "AQSH"],
  ];
  for (const [cyr, lat] of cases) assert.equal(cyrlToLatn(cyr), lat, cyr);
});
