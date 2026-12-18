import Std
/- Finite safety with non-total input constraints. A terminal observation
   has a legal input. No continuation is required after that observation.
   State means every relevant bit of memory, pipeline and history. -/
namespace Apollo
set_option autoImplicit false
variable {S I : Type}

structure Machine (S I : Type) where
  reset : S → Prop
  legal : S → I → Prop
  trans : S → I → S → Prop
  good : S → I → Prop

namespace Machine
variable (M : Machine S I)

def Window (s : Nat → S) (x : Nat → I) (n : Nat) : Prop :=
  (∀ t, t ≤ n → M.legal (s t) (x t)) ∧
  (∀ t, t < n → M.trans (s t) (x t) (s (t+1)))

def Violation (s : Nat → S) (x : Nat → I) (n : Nat) : Prop :=
  M.reset (s 0) ∧ M.Window s x n ∧ ¬M.good (s n) (x n)

def Simple (s : Nat → S) (n : Nat) : Prop :=
  ∀ a b, a < b → b ≤ n → s a ≠ s b

def Safe : Prop := ∀ s x n, ¬M.Violation s x n

-- Cut out a loop, preserving the *later input*, even for b = n.
theorem splice {s : Nat → S} {x : Nat → I} {n a b : Nat}
    (h : M.Violation s x n) (ab : a < b) (bn : b ≤ n) (cycle : s a = s b) :
    ∃ r y m, m < n ∧ M.Violation r y m := by
  let f (t : Nat) := if t < a then t else t+(b-a)
  have before (t : Nat) (lt : t < a) : f t = t := if_pos lt
  have after (t : Nat) (le : a ≤ t) : f t = t+(b-a) := if_neg (by omega)
  have endeq : f (n-(b-a)) = n := by rw [after _ (by omega)]; omega
  have same (t : Nat) (le : t ≤ a) : s (f t) = s t := by
    rcases Nat.lt_or_eq_of_le le with lt | eq
    · rw [before t lt]
    · subst t
      rw [after a (by omega), show a+(b-a)=b by omega,cycle]
  refine ⟨fun j => s (f j),fun j => x (f j),n-(b-a),by omega,?_,⟨?_,?_⟩,?_⟩
  · change M.reset (s (f 0))
    rw [same 0 (Nat.zero_le _)]
    exact h.1
  · intro j hj
    apply h.2.1.1
    unfold f
    split <;> omega
  · intro j hj
    change M.trans (s (f j)) (x (f j)) (s (f (j+1)))
    by_cases small : j<a
    · rw [same (j+1) (by omega),before j small]
      exact h.2.1.2 j (by omega)
    · rw [after (j+1) (by omega), after j (by omega),
          show j+1+(b-a) = j+(b-a)+1 by omega]
      exact h.2.1.2 (j+(b-a)) (by omega)
  · change ¬M.good (s (f (n-(b-a)))) (x (f (n-(b-a))))
    rw [endeq]
    exact h.2.2

-- A minimal counterexample has good earlier observations and no repeated
-- state. The proof uses well-founded descent, not an infinite-run axiom.
theorem shortest {s : Nat → S} {x : Nat → I} {n : Nat}
    (bad : M.Violation s x n) :
    ∃ r y m, M.Violation r y m ∧ Simple r m ∧ ∀ j, j<m → M.good (r j) (y j) := by
  induction n using Nat.strongRecOn generalizing s x with
  | ind n ih =>
    by_cases smaller : ∃ r y m, m<n ∧ M.Violation r y m
    · obtain ⟨r,y,m,lt,h⟩ := smaller
      exact ih m lt h
    · refine ⟨s,x,n,bad,?_,?_⟩
      · intro a b ab bn cyc
        exact smaller (M.splice bad ab bn cyc)
      · intro j hj
        apply Classical.byContradiction
        intro no
        exact smaller ⟨s,x,j,hj,bad.1,
          ⟨fun k hk => bad.2.1.1 k (by omega),fun k hk => bad.2.1.2 k (by omega)⟩,no⟩

theorem size {s : Nat → S} {n : Nat} (simple : Simple s n) (pool : List S)
    (in_pool : ∀ i, i ≤ n → s i ∈ pool) : n < pool.length := by
  classical
  induction n generalizing pool with
  | zero =>
    have head := in_pool 0 (by omega)
    cases pool <;> simp_all
  | succ n ih =>
    have left := ih (fun a b ab bn => simple a b ab (by omega))
        (pool.erase (s (n+1))) (by
          intro i hi
          exact (List.mem_erase_of_ne (simple i (n+1) (by omega) (by omega))).mpr
            (in_pool i (by omega)))
    rw [List.length_erase_of_mem (in_pool (n+1) (by omega))] at left
    omega

-- Base includes each reset-rooted observation before k. Step permits
-- arbitrary states but only legal simple k-edge windows. No last-state
-- transition is postulated. Both notions include properties of inputs.
def Base (k : Nat) : Prop :=
  ∀ s x n, n<k → ¬M.Violation s x n

def Step (k : Nat) : Prop :=
  ∀ s x, M.Window s x k → Simple s k →
    (∀ j, j<k → M.good (s j) (x j)) → M.good (s k) (x k)

theorem sound (k : Nat) (init : M.Base k) (step : M.Step k) : M.Safe := by
  intro s x n bad
  obtain ⟨a,b,t,h,simple,good⟩ := M.shortest bad
  by_cases lt : t<k
  · exact init a b t lt h
  let d := t-k
  have endeq : d+k=t := by unfold d; omega
  have hit := step (fun i => a (d+i)) (fun i => b (d+i))
    ⟨fun i hi => h.2.1.1 (d+i) (by omega), by
      intro i hi
      change M.trans (a (d+i)) (b (d+i)) (a (d+(i+1)))
      rw [← Nat.add_assoc]
      exact h.2.1.2 (d+i) (by omega)⟩
    (fun i j ij jk => simple (d+i) (d+j) (by omega) (by omega))
    (fun i hi => good (d+i) (by omega))
  change M.good (a (d+k)) (b (d+k)) at hit
  rw [endeq] at hit
  exact h.2.2 hit

theorem complete (pool : List S) (exhausts : ∀ s, s ∈ pool) :
    M.Safe ↔ ∃ k, k ≤ pool.length ∧ M.Base k ∧ M.Step k := by
  constructor
  · intro safe
    refine ⟨pool.length,Nat.le_refl _,fun s x t _ => safe s x t,?_⟩
    intro s x _ simple _
    exact False.elim (Nat.lt_irrefl _ (size simple pool (fun i _ => exhausts (s i))))
  · rintro ⟨k,_,base,step⟩
    exact M.sound k base step

theorem diameter (pool : List S) (exhausts : ∀ s, s ∈ pool) :
    M.Safe ↔ M.Base pool.length := by
  constructor
  · intro safe s x n _
    exact safe s x n
  · intro base s x n bad
    obtain ⟨a,b,t,h,simple,_⟩ := M.shortest bad
    exact base a b t (size simple pool (fun i _ => exhausts (a i))) h

-- In particular, n bits of retained state need no more than 2^n
-- observations on a shortest failing prefix. Inputs need not be counted.
theorem bits {n : Nat} (T : Machine (BitVec n) I) :
    (T.Safe ↔ T.Base (2^n)) ∧
    (T.Safe ↔ ∃ k, k ≤ 2^n ∧ T.Base k ∧ T.Step k) := by
  let all := List.ofFn (fun j : Fin (2^n) => (BitVec.ofFin j : BitVec n))
  have mem (s : BitVec n) : s ∈ all :=
    List.mem_ofFn.mpr ⟨s.toFin,BitVec.ofFin_toFin s⟩
  have len : all.length = 2^n := List.length_ofFn
  rw [← len]
  exact ⟨T.diameter all mem, T.complete all mem⟩

-- A safety proof for a simulation covers the concrete traces, in order.
-- The local obligations explicitly include the input and final predicate.
theorem project {T J : Type} (A : Machine T J) (p : S → T) (q : S → I → J)
    (reset : ∀ s, M.reset s → A.reset (p s))
    (legal : ∀ s i, M.legal s i → A.legal (p s) (q s i))
    (move : ∀ s i t, M.legal s i → M.trans s i t → A.trans (p s) (q s i) (p t))
    (reflect : ∀ s i, M.legal s i → A.good (p s) (q s i) → M.good s i)
    (safe : A.Safe) : M.Safe := by
  intro s x n bad
  apply safe (fun i => p (s i)) (fun i => q (s i) (x i)) n
  exact ⟨reset _ bad.1,
    ⟨fun j hj => legal _ _ (bad.2.1.1 j hj),
     fun j hj => move _ _ _ (bad.2.1.1 j (by omega)) (bad.2.1.2 j hj)⟩,
    fun ok => bad.2.2 (reflect _ _ (bad.2.1.1 n (Nat.le_refl _)) ok)⟩
end Machine
#print axioms Machine.splice
#print axioms Machine.shortest
#print axioms Machine.sound
#print axioms Machine.complete
#print axioms Machine.diameter
#print axioms Machine.project
#print axioms Machine.bits
/- The RAM rule used by the indexed word-level engine. All other registers
   are in H. A read may feed arbitrary next-state, legality and output
   logic. The sole restriction is that this logic sees storage only via
   the declared read ports. The memory starts with arbitrary contents. -/
namespace Store
variable {A D H X P : Type} [DecidableEq A]

def update (m : A → D) (w : Option (A × D)) (a : A) : D :=
  match w with
  | none => m a
  | some (b,d) => if b=a then d else m a

structure Circuit (A D H X P : Type) where
  start : H → Prop
  watch : H → A
  addr : H → X → P → A
  enable : H → X → (P → D) → Prop
  next : H → X → (P → D) → H
  put : H → X → (P → D) → Option (A × D)
  holds : H → X → (P → D) → Prop
  fixed : ∀ h x q, watch (next h x q) = watch h

namespace Circuit
variable (c : Circuit A D H X P)

def read (s : H × (A → D)) (x : X) (p : P) := s.2 (c.addr s.1 x p)

def full : Machine (H × (A → D)) X where
  reset := fun s => c.start s.1
  legal := fun s x => c.enable s.1 x (c.read s x)
  trans := fun s x t =>
    t.1 = c.next s.1 x (c.read s x) ∧ t.2 = update s.2 (c.put s.1 x (c.read s x))
  good := fun s x => c.holds s.1 x (c.read s x)

def port (s : H × D) (i : X × (P → D)) (j : P) :=
  if c.addr s.1 i.1 j = c.watch s.1 then s.2 else i.2 j

def small : Machine (H × D) (X × (P → D)) where
  reset := fun s => c.start s.1
  legal := fun s i => c.enable s.1 i.1 (c.port s i)
  trans := fun s i t =>
    t.1 = c.next s.1 i.1 (c.port s i) ∧
    t.2 = update (fun _ => s.2) (c.put s.1 i.1 (c.port s i)) (c.watch s.1)
  good := fun s i => c.holds s.1 i.1 (c.port s i)

def proj (s : H × (A → D)) := (s.1, s.2 (c.watch s.1))
theorem keep (s : H × (A → D)) (x : X) :
    c.port (c.proj s) (x,c.read s x) = c.read s x := by
  funext j
  simp only [port,proj,read]
  split <;> simp_all

theorem update_at (m : A → D) (w : Option (A × D)) (a : A) :
    update m w a = update (fun _ => m a) w a := by
  cases w <;> rfl

theorem forward (safe : c.small.Safe) : c.full.Safe := by
  apply Machine.project c.full c.small c.proj (fun s x => (x,c.read s x)) _ _ _ _ safe
  · intro s hs
    exact hs
  · intro s x legal
    simp only [small,c.keep]
    exact legal
  · intro s x t _ step
    rcases step with ⟨stepH,stepM⟩
    simp only [small,c.keep]
    simp only [proj]
    exact ⟨stepH,by rw [stepM,stepH,c.fixed,update_at]⟩
  · intro s x _ good
    simp only [small,c.keep] at good
    exact good

-- Concretize a witnessed prefix without assuming that *unobserved*
-- cells are consistent across reads. Every read in this witness hits
-- the stationary index. No such restriction is used by forward.
theorem backward {s : Nat → H × D} {i : Nat → X × (P → D)} {n : Nat}
    (bad : c.small.Violation s i n)
    (all : ∀ t, t≤n → ∀ j, c.addr (s t).1 (i t).1 j = c.watch (s t).1) :
    ∃ r, c.full.Violation r (fun t => (i t).1) n ∧
      ∀ t, t≤n → c.proj (r t) = s t := by
  let m : Nat → A → D := Nat.rec (fun _ => (s 0).2) (fun t z =>
    update z (c.put (s t).1 (i t).1 (c.port (s t) (i t))))
  let r (t : Nat) := ((s t).1,m t)
  have link (t : Nat) (le : t≤n) : m t (c.watch (s t).1) = (s t).2 := by
    induction t with
    | zero => rfl
    | succ t ih =>
      have step := bad.2.1.2 t (by omega)
      simp only [small] at step
      change update (m t) _ _ = _
      rw [step.1,c.fixed,update_at,ih (by omega)]
      exact step.2.symm
  have data (t : Nat) (le : t≤n) :
      c.read (r t) (i t).1 = c.port (s t) (i t) := by
    funext j
    simp only [port,read,r,all t le j,if_true,link t le]
  refine ⟨r,⟨bad.1,⟨?_,?_⟩,?_⟩,?_⟩
  · intro t h
    simp only [full,data t h]
    exact bad.2.1.1 t h
  · intro t h
    simp only [full,data t (by omega)]
    exact ⟨(bad.2.1.2 t h).1,rfl⟩
  · simp only [full,data n (by omega)]
    exact bad.2.2
  · intro t h
    simp only [proj,r,link t h]
end Circuit
end Store
#print axioms Store.Circuit.forward
#print axioms Store.Circuit.backward
end Apollo
