from __future__ import annotations

import unittest

from bs4 import BeautifulSoup

from collect_infostart import accept_url, next_catalog_url, readable_text, to_raw_item


TOOLS = "https://infostart.ru/1c/tools/"
PAGE_TWO = "https://infostart.ru/1c/tools/?PAGEN_1=2"


def soup_of(*hrefs: str) -> BeautifulSoup:
	links = "".join(f'<a href="{href}">page</a>' for href in hrefs)
	return BeautifulSoup(f"<html><body>{links}</body></html>", "lxml")


class NextCatalogUrlTests(unittest.TestCase):
	def test_prefers_same_catalog_over_object_view(self) -> None:
		soup = soup_of(
			"/1c/tools/?OBJECT_VIEW=25730&sort=active_from&PAGEN_1=2",
			"/1c/tools/?PAGEN_1=2",
		)
		self.assertEqual(next_catalog_url(soup, TOOLS), PAGE_TWO)

	def test_restores_catalog_when_pager_changes_filter(self) -> None:
		soup = soup_of("/1c/tools/?OBJECT_VIEW=25730&sort=active_from&PAGEN_1=2")
		self.assertEqual(next_catalog_url(soup, TOOLS), PAGE_TWO)

	def test_keeps_query_already_on_the_page(self) -> None:
		soup = soup_of("/1c/tools/?PAGEN_1=2")
		self.assertEqual(
			next_catalog_url(soup, "https://infostart.ru/1c/tools/?sort=active_from"),
			"https://infostart.ru/1c/tools/?sort=active_from&PAGEN_1=2",
		)

	def test_stops_when_catalog_has_no_pager(self) -> None:
		soup = soup_of("/1c/tools/2837773/")
		self.assertIsNone(next_catalog_url(soup, TOOLS))


def mojibake(text: str) -> str:
	return text.encode("utf-8").decode("cp1251")


SOURCE = {"name": "Infostart", "source_type": "site", "language": "ru"}
TOOL = "https://infostart.ru/1c/tools/2837200/"
ARTICLE = "https://infostart.ru/1c/articles/2837200/"
REPORT = "https://infostart.ru/1c/reports/2837200/"


class ReadableTextTests(unittest.TestCase):
	def test_repairs_utf8_read_as_cp1251(self) -> None:
		self.assertEqual(readable_text(mojibake("Прибыль после распределения")), "Прибыль после распределения")

	def test_repairs_nbsp_inside_mojibake(self) -> None:
		self.assertEqual(readable_text(mojibake("Решения всех задач")), "Решения всех задач")

	def test_leaves_normal_russian_alone(self) -> None:
		self.assertEqual(readable_text("Счёт-фактура для БГУ"), "Счёт-фактура для БГУ")

	def test_drops_card_when_text_stays_unreadable(self) -> None:
		title = mojibake("Прибыль") + "\u4e00"
		item = to_raw_item(
			{"title": title, "url": TOOL, "author": "prime9", "snippet": "нормальное описание", "blob": ""},
			SOURCE,
			600,
		)
		self.assertIsNone(item)

	def test_keeps_repaired_title(self) -> None:
		item = to_raw_item(
			{
				"title": mojibake("Прибыль после распределения"),
				"url": TOOL,
				"author": "ho_ope",
				"snippet": mojibake("Результат сохраняется в Excel."),
				"blob": "",
			},
			SOURCE,
			600,
		)
		self.assertIsNotNone(item)
		assert item is not None
		self.assertEqual(item["title"], "Прибыль после распределения")
		self.assertEqual(item["snippet"], "Результат сохраняется в Excel.")


class AcceptUrlTests(unittest.TestCase):
	def test_keeps_articles_and_tools(self) -> None:
		self.assertTrue(accept_url(ARTICLE, ""))
		self.assertTrue(accept_url(TOOL, "1 стартмани"))

	def test_drops_reports(self) -> None:
		self.assertFalse(accept_url(REPORT, "1 стартмани"))
		item = to_raw_item(
			{"title": "ТОРГ-12", "url": REPORT, "author": "prime9", "snippet": "описание", "blob": ""},
			SOURCE,
			600,
		)
		self.assertIsNone(item)

	def test_drops_ruble_tools(self) -> None:
		self.assertFalse(accept_url(TOOL, "1 500 руб"))


if __name__ == "__main__":
	unittest.main()
