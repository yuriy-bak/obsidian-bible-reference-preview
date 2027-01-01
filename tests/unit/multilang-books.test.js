const {
  assert,
  BibleReferenceParser,
  createBookMapping,
  createCombinedBookMappingFromBibleIndexData,
} = require("../helpers");

// Book names of every imported translation are recognized; the main translation keeps priority.
module.exports = async () => {
  const russian = [
    { id: 19, name: "Псалтирь", abbreviation: "Пс", aliases: [], chapterCount: 150 },
    { id: 23, name: "Исаия", abbreviation: "Ис", aliases: [], chapterCount: 66 },
    { id: 30, name: "Амос", abbreviation: "Ам", aliases: [], chapterCount: 9 },
    { id: 43, name: "Иоанна", abbreviation: "Ин", aliases: [], chapterCount: 21 },
    { id: 65, name: "Иуды", abbreviation: "Иуд", aliases: [], chapterCount: 1 },
  ];
  const english = [
    { id: 19, name: "Psalms", abbreviation: "Ps", aliases: [], chapterCount: 150 },
    { id: 23, name: "Isaiah", abbreviation: "Is", aliases: [], chapterCount: 66 },
    { id: 30, name: "Amos", abbreviation: "Am", aliases: [], chapterCount: 9 },
    { id: 43, name: "John", abbreviation: "Jn", aliases: [], chapterCount: 21 },
    { id: 65, name: "Jude", abbreviation: "Jud", aliases: [], chapterCount: 1 },
    { id: 67, name: "Tobit", abbreviation: "Tob", aliases: [], chapterCount: 14 },
  ];
  const ids = (parser, text) => parser.parse(text).map((reference) => reference.book);

  const combined = createBookMapping(russian, [english]);
  const parser = new BibleReferenceParser(combined);
  assert.deepStrictEqual(ids(parser, "Пс 22:1; Ps 23:1"), [19, 19]);
  assert.deepStrictEqual(ids(parser, "Is 53:5"), [23]);
  assert.deepStrictEqual(ids(parser, "Am 5:24"), [30]);
  assert.deepStrictEqual(ids(parser, "John 3:16, Jn 1:1"), [43, 43]);
  assert.deepStrictEqual(ids(parser, "Ин 3:16"), [43]);
  // One-chapter book by the other translation's name: "Jude 6" is a verse.
  assert.deepStrictEqual(parser.parse("Jude 6").map((r) => [r.book, r.chapterStart, r.verseStart]), [[65, 1, 6]]);
  // Generated prefixes come from the main translation only.
  assert.deepStrictEqual(ids(parser, "Псал 22:1"), [19]);
  assert.deepStrictEqual(ids(parser, "Psal 23:1"), []);
  // Displayed names stay the main translation's; a book missing there gets the other one's.
  assert.strictEqual(combined.idToDisplayName.get(19), "Пс");
  assert.strictEqual(combined.idToDisplayName.get(67), "Tob");
  assert.deepStrictEqual(ids(parser, "Tob 1:1"), [67]);

  // A clash with the main translation: the main one wins.
  const clash = new BibleReferenceParser(createBookMapping(
    [{ id: 1, name: "Бытие", abbreviation: "Быт", aliases: ["Ge"], chapterCount: 50 }],
    [[{ id: 66, name: "Genesis-like", abbreviation: "Ge", aliases: [], chapterCount: 22 }]],
  ));
  assert.deepStrictEqual(ids(clash, "Ge 1:1"), [1]);

  // A clash between two other translations: dropped from both, the rest still works.
  const otherClash = new BibleReferenceParser(createBookMapping(
    [{ id: 43, name: "Иоанна", abbreviation: "Ин", aliases: [], chapterCount: 21 }],
    [
      [{ id: 7, name: "Richter", abbreviation: "Ri", aliases: [], chapterCount: 21 }],
      [{ id: 8, name: "Ruth", abbreviation: "Ri", aliases: [], chapterCount: 4 }],
    ],
  ));
  assert.deepStrictEqual(ids(otherClash, "Ri 1:1"), []);
  assert.deepStrictEqual(ids(otherClash, "Richter 1:1; Ruth 1:1; Ин 1:1"), [7, 8, 43]);

  // Without other translations nothing changes.
  assert.deepStrictEqual(
    [...createBookMapping(russian).nameToId.entries()].sort(),
    [...createBookMapping(russian, []).nameToId.entries()].sort(),
  );

  // From the index: rebuilt from the translations left after one is removed.
  const toIndexBooks = (books) => Object.fromEntries(books.map((book) => [String(book.id), {
    name: book.name, abbreviation: book.abbreviation, aliases: book.aliases, path: "", chapterCount: book.chapterCount,
  }]));
  const data = {
    version: 2,
    translations: {
      rst: { name: "RST", language: "ru", importedAt: "", books: toIndexBooks(russian) },
      kjv: { name: "KJV", language: "en", importedAt: "", books: toIndexBooks(english) },
    },
  };
  assert.deepStrictEqual(ids(new BibleReferenceParser(createCombinedBookMappingFromBibleIndexData(data, "rst")), "Ps 23:1"), [19]);
  assert.deepStrictEqual(ids(new BibleReferenceParser(createCombinedBookMappingFromBibleIndexData(data, "kjv")), "Пс 22:1; Ps 23:1"), [19, 19]);
  delete data.translations.kjv;
  assert.deepStrictEqual(ids(new BibleReferenceParser(createCombinedBookMappingFromBibleIndexData(data, "rst")), "Ps 23:1"), []);
  // A generated prefix needs two letters after the book number: "3 и 4" is not 3 John 4.
  const numbered = [
    { id: 11, name: "3 Царств", abbreviation: "3Цар", aliases: [], chapterCount: 22 },
    { id: 43, name: "Иоанна", abbreviation: "Ин", aliases: [], chapterCount: 21 },
    { id: 46, name: "1 Коринфянам", abbreviation: "1Кор", aliases: [], chapterCount: 16 },
    { id: 63, name: "2 Иоанна", abbreviation: "2Ин", aliases: [], chapterCount: 1 },
    { id: 64, name: "3 Иоанна", abbreviation: "3Ин", aliases: [], chapterCount: 1, customAliases: ["Т"] },
  ];
  const chinese = [{ id: 1, name: "创世记", abbreviation: "创", aliases: [], chapterCount: 50 }];
  const numberedParser = new BibleReferenceParser(createBookMapping(numbered, [chinese]));
  for (const text of ["3 и 4", "было 3 и 4 стиха", "2 и 3", "3и 4", "3 ц 5:1", "1 к 13:4"]) {
    assert.deepStrictEqual(ids(numberedParser, text), [], text);
  }
  assert.deepStrictEqual(ids(numberedParser, "3 Ин 4; 3 ио 4; 3Иоанна 4"), [64, 64, 64]);
  assert.deepStrictEqual(ids(numberedParser, "3 Ца 5:1 и 1 Ко 13:4"), [11, 46]);
  // One-letter names set on purpose stay: the user's own and a translation's abbreviation.
  assert.deepStrictEqual(ids(numberedParser, "Т 4"), [64]);
  assert.deepStrictEqual(ids(numberedParser, "创 1:1"), [1]);
};
