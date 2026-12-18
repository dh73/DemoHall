import Std
/- Conditional metatheorems for the Apollo experiment.
   No RTL semantics is postulated here. In particular there is no axiom
   identifying a certificate, a source file, or an implementation with an
   instance of a theorem. The report lists each outstanding premise. -/
namespace Apollo
set_option autoImplicit false

/- 1. Simultaneous k-induction. P refers to observations on any chosen
   legal path. The first premise covers each existing short prefix. -/
theorem joint_induction {α : Type} (k : Nat) (member : α → Prop) (P : Nat → α → Prop)
    (base : ∀ t, t < k → ∀ i, member i → P t i)
    (step : ∀ t, k ≤ t →
        (∀ f, f < t → t ≤ f+k → ∀ j, member j → P f j) →
        ∀ i, member i → P t i) :
    ∀ t i, member i → P t i := by
  intro t
  induction t using Nat.strongRecOn with
  | ind t ih =>
    by_cases small : t < k
    · exact base t small
    · apply step t (Nat.le_of_not_gt small)
      intro f hf _
      exact ih f hf

/- 2. Deletion completeness for the chosen vocabulary and depth only.
   W is the domain of legal step windows. H i is i over all k preceding
   frames. G i is its value at the final observation. -/
section Closure
variable {α W : Type} (base : α → Prop) (H G : W → α → Prop)
def Closed (set : α → Prop) : Prop :=
  ∀ i, set i → base i ∧ ∀ w, (∀ j, set j → H w j) → G w i
inductive Remove : (α → Prop) → (α → Prop) → Prop
| stop (s) : Remove s s
| erase (s f : α → Prop) (i : α) (hi : s i)
    (why : ¬base i ∨ ∃ w, (∀ j, s j → H w j) ∧ ¬G w i)
    (rest : Remove (fun j => s j ∧ j ≠ i) f) : Remove s f

theorem maximal {initial final : α → Prop}
    (chain : Remove base H G initial final) (closed : Closed base H G final) :
    Closed base H G final ∧ ∀ other, Closed base H G other →
      (∀ j, other j → initial j) → ∀ j, other j → final j := by
  refine ⟨closed, ?_⟩
  intro other ok subset
  clear closed
  induction chain with
  | stop _ => exact subset
  | erase s f i _ why _ ih =>
    apply ih
    intro j chosen
    refine ⟨subset j chosen, ?_⟩
    intro eq
    subst j
    rcases why with h | ⟨w, previous, fails⟩
    · exact h (ok i chosen).1
    · exact fails ((ok i chosen).2 w (fun a ha => previous a (subset a ha)))
end Closure

/- 3. Observational refinement over a finite demand of N commands.
   The logical state includes every persistent memory, cache and random
   state that may influence a future result. Only commits are observable.
   Reset or explicit abort ends the epoch. -/
section Trace
variable {A C X Y : Type}
def count (event : Nat → Option Y) : Nat → Nat
 | 0 => 0
 | t+1 => count event t + (event t).isSome.toNat

def state (initial : A) (next : A → X → A × Y) (inputs : Nat → X) : Nat → A
 | 0 => initial
 | i+1 => (next (state initial next inputs i) (inputs i)).1

theorem monotone (event : Nat → Option Y) {i j : Nat} (h : i ≤ j) :
    count event i ≤ count event j := by
  induction h with
  | refl => exact Nat.le_refl _
  | step h ih => rw [count]; exact Nat.le_trans ih (Nat.le_add_right ..)

theorem unique_index (event : Nat → Option Y) {i j : Nat} {y z : Y}
    (at_i : event i = some y) (at_j : event j = some z)
    (same : count event i = count event j) : i = j := by
  rcases Nat.lt_trichotomy i j with ij | eq | ji
  · have h := monotone event (show i+1 ≤ j from ij)
    simp [count,at_i] at h
    omega
  · exact eq
  · have h := monotone event (show j+1 ≤ i from ji)
    simp [count,at_j] at h
    omega

-- Fairness only concerns provision of service. It does not stipulate a
-- completed output. Nonproductive cycles must preserve or reduce the variant.
theorem eventually_progress (N : Nat) (event : Nat → Option Y)
    (rank : Nat → Nat) (service : Nat → Prop)
    (weak : ∀ t, count event t < N → event t = none → rank (t+1) ≤ rank t)
    (strict : ∀ t, count event t < N → event t = none → service t → rank (t+1) < rank t)
    (fair : ∀ t, (∀ u, t ≤ u → count event u < N) → ∃ u, t ≤ u ∧ service u)
    (i : Nat) (due : count event i < N) :
    ∃ j, count event i < count event j := by
  apply Classical.byContradiction
  intro never
  have limit (u : Nat) : count event u ≤ count event i :=
    Nat.le_of_not_gt (fun h => never ⟨u,h⟩)
  have owed (u : Nat) : count event u < N := Nat.lt_of_le_of_lt (limit u) due
  have quiet (u : Nat) (hu : i ≤ u) : event u = none := by
    cases act : event u with
    | none => rfl
    | some y =>
      have h := limit (u+1)
      simp [count,act] at h
      have old := monotone event hu
      omega
  have down (a b : Nat) (ha : i ≤ a) (ab : a ≤ b) : rank b ≤ rank a := by
    induction ab with
    | refl => exact Nat.le_refl _
    | @step b ab ih =>
      exact Nat.le_trans (weak b (owed b) (quiet b (Nat.le_trans ha ab))) ih
  have lower (n : Nat) : ∃ t, i ≤ t ∧ rank t + n ≤ rank i := by
    induction n with
    | zero => exact ⟨i, Nat.le_refl _, Nat.le_refl _⟩
    | succ n ih =>
      obtain ⟨t, ht, cap⟩ := ih
      obtain ⟨u, tu, serves⟩ := fair t (fun j _ => owed j)
      have iu := Nat.le_trans ht tu
      have h₁ := down t u ht tu
      have h₂ := strict u (owed u) (quiet u iu) serves
      exact ⟨u+1, by omega, by omega⟩
  obtain ⟨u, _, below⟩ := lower (rank i+1)
  omega

theorem transact (N : Nat) (initial : A) (next : A → X → A × Y) (inputs : Nat → X)
    (rtl : Nat → C) (event : Nat → Option Y) (R : C → A → Prop)
    (init : R (rtl 0) initial)
    (silent : ∀ t s, R (rtl t) s → event t = none → R (rtl (t+1)) s)
    (commit : ∀ t s y, R (rtl t) s → event t = some y →
        count event t < N ∧
        y = (next s (inputs (count event t))).2 ∧
        R (rtl (t+1)) (next s (inputs (count event t))).1)
    (live : ∀ t, count event t < N → ∃ u, count event t < count event u) :
    (∀ t, R (rtl t) (state initial next inputs (count event t))) ∧
    ∀ n y, (∃ t, count event t = n ∧ event t = some y) ↔
       n < N ∧ y = (next (state initial next inputs n) (inputs n)).2 := by
  have inv (t : Nat) : R (rtl t) (state initial next inputs (count event t)) := by
    induction t with
    | zero => exact init
    | succ t ih =>
      cases ev : event t with
      | none => simpa [count,ev] using silent t _ ih ev
      | some y => simpa [count,ev,state] using (commit t _ y ih ev).2.2
  have reached (m : Nat) (hm : m ≤ N) : ∃ t, m ≤ count event t := by
    induction m with
    | zero => exact ⟨0,Nat.zero_le _⟩
    | succ m ih =>
      obtain ⟨t, ht⟩ := ih (by omega)
      by_cases done : m < count event t
      · exact ⟨t,done⟩
      obtain ⟨u, hu⟩ := live t (by omega)
      exact ⟨u,by omega⟩
  refine ⟨inv, ?_⟩
  intro n y
  have some_output (t : Nat) (past : n < count event t) :
      ∃ s z, count event s = n ∧ event s = some z := by
    induction t with
    | zero => simp [count] at past
    | succ t ih =>
      by_cases earlier : n < count event t
      · exact ih earlier
      cases ev : event t with
      | none => simp [count,ev] at past; omega
      | some z =>
        simp [count,ev] at past
        exact ⟨t,z,by omega,ev⟩
  constructor
  · rintro ⟨t, eq, action⟩
    obtain ⟨safe, value, _⟩ := commit t _ y (inv t) action
    rw [eq] at safe value
    exact ⟨safe,value⟩
  · rintro ⟨needed, value⟩
    obtain ⟨t,h⟩ := reached (n+1) needed
    obtain ⟨s,z,eq,action⟩ := some_output t h
    have right := (commit s _ z (inv s) action).2.1
    rw [eq] at right
    rw [value, ←right]
    exact ⟨s,eq,action⟩
end Trace

-- The cost of the backward edge at XNXT. 'room' is the number of
-- remaining forward words including the current decode. The self-loop
-- consumes an expert and one decode, even when PC decreases.
theorem back_edge (room remaining width : Nat) (can : 0 < room) :
    room + (remaining+1)*width = (room-1+width) + remaining*width + 1 := by
  rw [Nat.succ_mul]
  omega

-- A token discarded below an older settled K-th score cannot affect
-- the clipped prefix count of *any* threshold, with any common suffix.
-- The premise follows by monotonicity of the order for every earlier
-- token counted in the K receipts. Equal scores keep their earlier slot.
theorem discard_count (k old later : Nat) (wins : Bool)
    (paid : wins = true → k ≤ old) :
    min k (old + wins.toNat + later) = min k (old + later) := by
  cases wins <;> simp_all <;> omega

#print axioms joint_induction
#print axioms maximal
#print axioms unique_index
#print axioms eventually_progress
#print axioms transact
#print axioms back_edge
#print axioms discard_count
end Apollo
