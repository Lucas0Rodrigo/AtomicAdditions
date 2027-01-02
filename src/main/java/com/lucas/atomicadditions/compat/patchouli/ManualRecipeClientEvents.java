package com.lucas.atomicadditions.compat.patchouli;

import net.neoforged.api.distmarker.Dist;
import net.neoforged.neoforge.client.event.ClientPlayerNetworkEvent;
import net.neoforged.bus.api.SubscribeEvent;
import net.neoforged.fml.common.EventBusSubscriber;

@EventBusSubscriber(modid = "atomicadditions", value = Dist.CLIENT)
public final class ManualRecipeClientEvents {
    private ManualRecipeClientEvents() {}

    @SubscribeEvent
    public static void onLogout(ClientPlayerNetworkEvent.LoggingOut event) {
        ManualRecipeNetwork.clearClient();
    }
}
