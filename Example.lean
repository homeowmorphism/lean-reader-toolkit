-- Start at 0. Take steps of two on a clock with n positions.
def walk (n : Nat) := (List.range n).map (fun k => (2 * k) % n)

#eval walk 7
#eval walk 6

-- Every position appears. Change 7 to 6 in this example.
example : (walk 7).contains 1 = true := by decide
example : (List.range 7).all (walk 7).contains = true := by decide

-- On the six-position clock, 1 is out of reach.
example : (walk 6).contains 1 = false := by decide
