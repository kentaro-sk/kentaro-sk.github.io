# 実装計画: visual-effects

> 逆生成ドラフト。実装済みを完了として記録。

- [x] 1. 4つのカスタム要素
- [x] 1.1 (P) particle-field
  - 属性で点群の数・色・図形を変えられ、図形間を変形して循環する
  - _Boundary: particle-field_
  - _Requirements: 1.1, 3.1, 3.3_
- [x] 1.2 (P) journey-scene
  - `bg` と `animate` で背景と動きを切り替えられる
  - _Boundary: journey-scene_
  - _Requirements: 1.4, 3.1_
- [x] 1.3 (P) dream-city
  - 6枚が時間順に切り替わり、`cycle` `sources` `start` が効く
  - _Boundary: dream-city_
  - _Requirements: 1.2, 3.1, 3.2_
- [x] 1.4 (P) flow-cycle
  - 項目と中央文言を属性で変えられる
  - _Boundary: flow-cycle_
  - _Requirements: 1.3, 3.1_
- [x] 2. 共通の負荷制御
- [x] 2.1 動きの抑制・画面外停止・二重登録防止
  - 動きを減らす設定で止まり、画面外で更新されず、二重登録しない
  - _Requirements: 2.1, 2.2, 2.3_
- [ ] 3. 受入確認（オーナー）
- [ ] 3.1 性能スコアの原因切り分けを依頼するか決める
  - index 0.5 / mobility-3d 0.6 の要因が演出か他かを調べるか決める（調査のみで見た目は変えない）
  - _Requirements: 2.2_
