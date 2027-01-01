package com.lucas.atomicadditions.compat.patchouli;

import net.minecraftforge.api.distmarker.Dist;
import net.minecraftforge.client.event.ClientPlayerNetworkEvent;
import net.minecraftforge.eventbus.api.SubscribeEvent;
import net.minecraftforge.fml.common.Mod;

@Mod.EventBusSubscriber(modid = "atomicadditions", value = Dist.CLIENT, bus = Mod.EventBusSubscriber.Bus.FORGE)
public final class ManualRecipeClientEvents {
    private ManualRecipeClientEvents() {}

    @SubscribeEvent
    public static void onLogout(ClientPlayerNetworkEvent.LoggingOut event) {
        ManualRecipeNetwork.clearClient();
    }
}
