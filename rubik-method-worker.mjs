self.addEventListener("message", async ({ data }) => {
  try {
    const { method, facelets } = data;
    let plan;
    if (method === "beginner") {
      const { solveBeginner3x3 } = await import("./rubik-beginner-solver.mjs?v=1");
      plan = await solveBeginner3x3(facelets);
    } else if (method === "cfop" || method === "two-look") {
      const { solveCfop } = await import("./rubik-cfop-solver.mjs?v=1");
      plan = await solveCfop(facelets, { twoLook: method === "two-look" });
    } else if (method === "zz" || method === "petrus") {
      const { solvePetrus, solveZz } = await import("./rubik-block-solvers.mjs?v=1");
      const solve = method === "zz" ? solveZz : solvePetrus;
      plan = await solve(facelets);
    } else {
      throw new Error("Phương pháp giải này chưa được hỗ trợ.");
    }
    self.postMessage({ algorithm: plan.moves.join(" "), stages: plan.stages });
  } catch (error) {
    self.postMessage({ error: error?.message || "Chưa tìm được lời giải cho phương pháp này." });
  }
});
