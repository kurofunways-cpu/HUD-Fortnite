local RS, SSS = game:GetService("ReplicatedStorage"), game:GetService("ServerScriptService")
print("versão do lugar", game.PlaceVersion, "studio", game:GetService("RunService"):IsStudio(), "servidor", game:GetService("RunService"):IsServer())
local function etapa(n, f)
	local t = os.clock()
	local ok, e = xpcall(f, function(m) return tostring(m) .. "\n" .. debug.traceback() end)
	print(string.format("%s %s %.2f s %s", if ok then "OK  " else "ERRO", n, os.clock() - t, if ok then tostring(e or "") else tostring(e)))
	return ok
end
for _, c in SSS:GetDescendants() do if c:IsA("Script") then print("script", c:GetFullName(), c.Enabled, #c.Source) end end
print("Rede", RS:FindFirstChild("Rede"), "Mapa", workspace:FindFirstChild("Mapa_selva"), "Falha", workspace:GetAttribute("Falha"), "Passo", workspace:GetAttribute("Passo"))
local S = SSS:WaitForChild("Servidor", 10)
if not RS:FindFirstChild("Rede") then local r = Instance.new("Folder"); r.Name = "Rede"; for n, c in { Certo = "RemoteEvent", Leve = "UnreliableRemoteEvent" } do local e = Instance.new(c); e.Name = n; e.Parent = r end; r.Parent = RS end
local M = {}
for _, n in { "Arte", "Mapa", "Modelos", "Placar", "Caca", "Sala", "Torneio" } do etapa("require " .. n, function() M[n] = require(S[n]) end) end
etapa("cores", function() M.Mapa.cores() end)
etapa("altura", function() return M.Mapa.abreChao("selva").altura(30, 30) end)
etapa("chao selva", function() M.Mapa.chao("selva") end)
etapa("chao ruinas", function() M.Mapa.chao("ruinas") end)
local a, b = workspace.Terrain:ReadVoxels(Region3.new(Vector3.new(80, -40, 80), Vector3.new(84, 60, 84)), 4)
local L = {}; for y = 1, a.Size.Y do table.insert(L, a[1][y][1].Name .. string.format(":%.1f", b[1][y][1])) end; print("coluna em 80,80:", table.concat(L, " "))
local hit = workspace:Raycast(Vector3.new(0, 50, 0), Vector3.new(0, -100, 0)); print("raio na arena", hit and hit.Instance:GetFullName(), hit and hit.Position)
hit = workspace:Raycast(Vector3.new(82, 200, 82), Vector3.new(0, -400, 0)); print("raio fora", hit and hit.Instance:GetFullName(), hit and hit.Position)
etapa("bola", function() M.Modelos.bola() end)
etapa("malha", function() print("ligada", M.Arte.ligada, M.Arte.motivo) end)
etapa("corpo", function() M.Modelos.corpo(); local c = RS.Modelos:FindFirstChild("Corpo"); print("corpo", c); if c then for _, d in c:GetDescendants() do if d:IsA("Motor6D") or d:IsA("AnimationConstraint") then print("junta", d.ClassName, d.Name) end end end end)
etapa("armas", function() M.Modelos.armas() end)
etapa("monta selva", function() M.Mapa.monta("selva") end)
etapa("lugar", function() return table.concat({ M.Mapa.lugar("selva", Random.new()) }, ", ") end)
print("peças", #workspace:GetDescendants())
-- 1798308466
