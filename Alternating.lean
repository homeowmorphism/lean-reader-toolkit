-- The cycle (1 5 2) is the product (1 2)(1 5), read from right to left.
def swap (a b x : Nat) : Nat :=
  if x = a then b else if x = b then a else x

def cycle (x : Nat) := swap 1 2 (swap 1 5 x)

#eval [1, 2, 3, 4, 5].map cycle
example : [1, 2, 3, 4, 5].map cycle = [5, 1, 3, 4, 2] := by decide

-- Try reversing the order of the two swaps in cycle.
