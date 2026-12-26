local L = {{"selva_gente corpo_m","106969361870658"},{"selva_gente corpo_f","90137184465424"},{"ruinas_gente corpo_e","133575431801702"},{"extra capa","132275023285014"},{"extra fita","87718875334841"}}

local AS = game:GetService("AssetService")
for _, q in L do
	local e = AS:CreateEditableMeshAsync(Content.fromUri("rbxassetid://" .. q[2])); local B = e:GetBones(); print("MALHA", q[1], #B)
	for i, b in B do local n = e:GetBoneName(b); if i < 9 or n == "hand_l" then local p = e:GetBoneParent(b); print("  ", n, p and p ~= 0 and e:GetBoneName(p) or "-", e:GetBoneCFrame(b), e:GetBoneIsVirtual and pcall(function() return e:GetBoneIsVirtual(b) end)) end end
	local V = e:GetVertices(); for i = 1, #V, math.floor(#V / 5) do local vb, vw = e:GetVertexBones(V[i]), e:GetVertexBoneWeights(V[i]); local t = {}; for k, b in vb do table.insert(t, e:GetBoneName(b) .. string.format("=%.2f", vw[k] or -1)) end; print("   v", e:GetPosition(V[i]), table.concat(t, " ")) end
end
local m = AS:LoadAssetAsync(83981100898024); for _, d in m:GetDescendants() do if d:IsA("Bone") then print("osso", d:GetFullName():sub(-40), d.Position) end end
