# 言語ごとの道具

プロジェクトに入っているものを先に使う。入っていなければ、足す前に聞く。一度だけ試すなら `npx` などで、依存に加えずに動かす。

| 言語        | 改名・移動・書き換え                          | 未使用の検出                    | 依存の図、循環、境界の規則                                |
| ----------- | --------------------------------------------- | ------------------------------- | --------------------------------------------------------- |
| JS/TS       | 言語サーバー、ts-morph、jscodeshift、ast-grep | knip、`tsc --noUnusedLocals`    | dependency-cruiser、madge、eslint-plugin-boundaries       |
| Python      | rope、LibCST                                  | vulture、ruff(F401、F841)       | import-linter、pydeps                                     |
| Go          | `gopls rename`、`gofmt -r`                    | staticcheck、`deadcode`         | 循環はコンパイラが拒む。境界は `internal/`、depguard      |
| Java/Kotlin | OpenRewrite、IDE                              | IDE の検査、detekt              | ArchUnit、jdeps                                           |
| C#          | Roslyn、IDE                                   | IDE の検査                      | NetArchTest、ArchUnitNET                                  |
| PHP         | Rector                                        | PHPStan、Psalm                  | deptrac                                                   |
| Ruby        | rubocop `-A`、synvert                         | debride                         | packwerk                                                  |
| Rust        | rust-analyzer                                 | コンパイラの警告、cargo-machete | クレートの循環はコンパイラが拒む。公開範囲は `pub(crate)` |

どの言語でも、次は手元の道具だけでできる。

- 変更回数と、一緒に変わる組: `scripts/survey.mjs`(Git の履歴だけを見る)
- 改名漏れ: 古い名前を、文字列も含めて `git grep -n` で検索する
