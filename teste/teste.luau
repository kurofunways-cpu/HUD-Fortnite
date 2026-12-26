local AS = game:GetService("AssetService")
local function arv(o, n) for _, d in o:GetChildren() do print(string.rep("  ", n) .. d.ClassName, d.Name, d:IsA("BasePart") and tostring(d.Position) or "", d:IsA("Bone") and tostring(d.CFrame) or "", (d:IsA("Motor6D") or d:IsA("Weld")) and tostring(d.Part0) .. ">" .. tostring(d.Part1) or ""); if n < 5 then arv(d, n + 1) end end end
local m = AS:LoadAssetAsync(104983624194974)
local mo = m:FindFirstChildOfClass("Model") or m
print("raiz", m, #m:GetChildren()); 
local k = 0; for _, d in m:GetDescendants() do if not d:IsA("CFrameValue") and k < 45 then k += 1; print(d.ClassName, d:GetFullName(), d:IsA("Bone") and tostring(d.CFrame) or "", (d:IsA("Motor6D") or d:IsA("Weld")) and tostring(d.Part0) .. ">" .. tostring(d.Part1) or "") end end
local function le(id, nome)
	local ok, e = pcall(function() return AS:CreateEditableMeshAsync(Content.fromUri("rbxassetid://" .. id)) end)
	print("EDIT", nome, ok, ok and "" or e); if not ok then return end
	local V = e:GetVertices(); print("  pontos", #V); for i = 1, 4 do print("  v", e:GetPosition(V[i])) end
	local N, C, U = e:GetNormals(), e:GetColors(), e:GetUVs(); print("  normais", #N, "cores", #C, "uvs", #U)
	for i = 1, 3 do if N[i] then print("  n", e:GetNormal(N[i])) end; if C[i] then print("  c", e:GetColor(C[i]), e:GetColorAlpha(C[i])) end; if U[i] then print("  u", e:GetUV(U[i])) end end
	local F = e:GetFaces(); print("  faces", #F); local b = pcall(function() print("  ossos", #e:GetBones()) end)
	for i = 1, 3 do local f = F[i]; local fv, fc, fu = e:GetFaceVertices(f), e:GetFaceColors(f), e:GetFaceUVs(f); print("  face", e:GetPosition(fv[1]), e:GetColor(fc[1]), e:GetUV(fu[1])) end
end
le(121952989763216, "pedra3"); le(106969361870658, "corpo_m")
local S = m:FindFirstChild("chao_arena00", true); print(S)
for _, n in { "AssetService", "InsertService" } do print(n, game:GetService(n)) end
-- os scripts do jogo aqui dentro
print("Falha", workspace:GetAttribute("Falha"), "Mundo", workspace:GetAttribute("Mundo"), "Servidor", workspace:GetAttribute("Servidor"), "Rede", game.ReplicatedStorage:FindFirstChild("Rede"))
local par = RaycastParams.new(); par.IgnoreWater = true
for _, q in { { 0, 0 }, { 30, 30 }, { 82, 82 }, { 120, 60 }, { -150, 90 }, { 100, -160 } } do local h = workspace:Raycast(Vector3.new(q[1], 120, q[2]), Vector3.new(0, -300, 0), par); local q2 = RaycastParams.new(); q2.FilterType = Enum.RaycastFilterType.Include; q2.FilterDescendantsInstances = { workspace.Terrain }; q2.IgnoreWater = true; local t = workspace:Raycast(Vector3.new(q[1], 120, q[2]), Vector3.new(0, -300, 0), q2); print("raio", q[1], q[2], h and h.Instance.Name, h and h.Position.Y, "terreno", t and t.Position.Y) end
local ag = workspace:Raycast(Vector3.new(0, 60, -120), Vector3.new(0, -200, 0)); print("agua", ag and ag.Material, ag and ag.Position.Y)
local ok, M = pcall(require, game.ServerScriptService.Servidor.Mapa); print("Mapa", ok, ok and "" or M); if ok then local d = M.abreChao("selva"); for _, q in { { 30, 30 }, { 82, 82 }, { 120, 60 }, { -150, 90 }, { 100, -160 } } do print("altura do jogo", q[1], q[2], d.altura(q[1] / 3, q[2] / 3) * 3) end; print("agua do jogo", d.agua * 3) end
