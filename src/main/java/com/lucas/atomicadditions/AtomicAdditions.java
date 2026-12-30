package com.lucas.atomicadditions;

import com.lucas.atomicadditions.advancement.AtomicAdvancements;
import com.lucas.atomicadditions.chemical.*;
import com.lucas.atomicadditions.item.ActivatedCrystalBakedModel;
import com.lucas.atomicadditions.item.ActivatedCrystalItem;
import com.lucas.atomicadditions.multiblock.*;
import com.lucas.atomicadditions.recipes.AtomicActivatedCrystalRecipeInjector;
import com.lucas.atomicadditions.recipes.AtomicRecipeSerializers;
import com.lucas.atomicadditions.recipes.AtomicRecipes;
import com.mojang.logging.LogUtils;
import mekanism.common.lib.multiblock.MultiblockCache;
import mekanism.common.lib.multiblock.MultiblockManager;
import mekanism.common.registration.impl.SoundEventDeferredRegister;
import mekanism.common.registration.impl.SoundEventRegistryObject;
import mekanism.common.registration.impl.TileEntityTypeRegistryObject;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.screens.MenuScreens;
import net.minecraft.client.renderer.blockentity.BlockEntityRenderers;
import net.minecraft.client.resources.model.ModelResourceLocation;
import net.minecraft.core.registries.BuiltInRegistries;
import net.minecraft.core.registries.Registries;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.sounds.SoundEvent;
import net.minecraft.world.item.BlockItem;
import net.minecraft.world.item.CreativeModeTabs;
import net.minecraft.world.item.Item;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.level.block.Block;
import net.minecraft.world.level.block.entity.BlockEntityType;
import net.minecraft.world.level.block.state.BlockBehaviour;
import net.minecraft.world.level.material.MapColor;
import net.minecraftforge.api.distmarker.Dist;
import net.minecraftforge.client.event.ModelEvent;
import net.minecraftforge.client.event.RegisterColorHandlersEvent;
import net.minecraftforge.common.MinecraftForge;
import net.minecraftforge.event.BuildCreativeModeTabContentsEvent;
import net.minecraftforge.event.server.ServerStartingEvent;
import net.minecraftforge.eventbus.api.IEventBus;
import net.minecraftforge.eventbus.api.SubscribeEvent;
import net.minecraftforge.fml.common.Mod;
import net.minecraftforge.fml.event.lifecycle.FMLClientSetupEvent;
import net.minecraftforge.fml.event.lifecycle.FMLCommonSetupEvent;
import net.minecraftforge.fml.javafmlmod.FMLJavaModLoadingContext;
import net.minecraftforge.registries.DeferredRegister;
import net.minecraftforge.registries.ForgeRegistries;
import net.minecraftforge.registries.RegistryObject;
import org.slf4j.Logger;
import net.minecraft.world.level.block.SoundType;
import net.minecraftforge.fml.ModLoadingContext;
import net.minecraftforge.fml.config.ModConfig;
import com.lucas.atomicadditions.item.AtomicBlockItem;
import net.minecraft.world.item.Rarity;

@Mod(AtomicAdditions.MODID)
public class AtomicAdditions {

    public static final String MODID = "atomicadditions";

    public static final Logger LOGGER =
            LogUtils.getLogger();

    public static final SoundEventDeferredRegister SOUND_EVENTS =
            new SoundEventDeferredRegister(MODID);

    public static final SoundEventRegistryObject<SoundEvent> AMR_SOUND =
            SOUND_EVENTS.register(
                    "tile.machine.amr"
            );

    public static final DeferredRegister<Block> BLOCKS =
            DeferredRegister.create(
                    ForgeRegistries.BLOCKS,
                    MODID
            );

    public static final DeferredRegister<BlockEntityType<?>>
            BLOCK_ENTITIES =
            DeferredRegister.create(
                    ForgeRegistries.BLOCK_ENTITY_TYPES,
                    MODID
            );

    public static final DeferredRegister<Item> ITEMS =
            DeferredRegister.create(
                    ForgeRegistries.ITEMS,
                    MODID
            );

    public static final DeferredRegister<net.minecraft.world.item.CreativeModeTab>
            CREATIVE_MODE_TABS =
            DeferredRegister.create(
                    Registries.CREATIVE_MODE_TAB,
                    MODID
            );

    public static final MultiblockManager<AtomicMultiblockData>
            ATOMIC_MANAGER =
            new MultiblockManager<>(
                    "atomic",
                    MultiblockCache::new,
                    AtomicValidator::new
            );

    public static final RegistryObject<Block> CASING =
            BLOCKS.register(
                    "casing",
                    AtomicAdditions::createCasing
            );

    public static final RegistryObject<Block> CASING_PORT =
            BLOCKS.register(
                    "casing_port",
                    AtomicAdditions::createCasingPort
            );

    public static final RegistryObject<Block> NIOBIUM_COIL =
            BLOCKS.register(
                    "niobium_coil",
                    () -> new NiobiumCoilBlock(
                            BlockBehaviour.Properties.of()
                                    .mapColor(MapColor.COLOR_PURPLE)
                                    .strength(3.5F, 6.0F)
                                    .requiresCorrectToolForDrops()
                                    .sound(SoundType.METAL)
                                    .noOcclusion()
                    )
            );

    public static final RegistryObject<BlockEntityType<AtomicCasingBlockEntity>>
            ATOMIC_CASING_BLOCK_ENTITY =
            BLOCK_ENTITIES.register(
                    "atomic_casing",
                    () -> BlockEntityType.Builder.of(
                            AtomicCasingBlockEntity::new,
                            CASING.get()
                    ).build(null)
            );

    public static final RegistryObject<BlockEntityType<AtomicPortBlockEntity>>
            ATOMIC_PORT_BLOCK_ENTITY =
            BLOCK_ENTITIES.register(
                    "atomic_port",
                    () -> BlockEntityType.Builder.of(
                            AtomicPortBlockEntity::new,
                            CASING_PORT.get()
                    ).build(null)
            );

    public static final RegistryObject<Item> CASING_ITEM =
            ITEMS.register(
                    "casing",
                    () -> new AtomicBlockItem(
                            CASING.get(),
                            new Item.Properties(),
                            "casing"
                    )
            );

    public static final RegistryObject<Item> CASING_PORT_ITEM =
            ITEMS.register(
                    "casing_port",
                    () -> new AtomicBlockItem(
                            CASING_PORT.get(),
                            new Item.Properties(),
                            "casing_port"
                    )
            );

    public static final RegistryObject<Item> NIOBIUM_COIL_ITEM =
            ITEMS.register(
                    "niobium_coil",
                    () -> new AtomicBlockItem(
                            NIOBIUM_COIL.get(),
                            new Item.Properties().rarity(Rarity.EPIC),
                            "niobium_coil"
                    )
            );

    public static final RegistryObject<Item> ACTIVATED_CRYSTAL =
            ITEMS.register(
                    "activated_crystal",
                    () -> new ActivatedCrystalItem(
                            new Item.Properties()
                    )
            );

    /**
     * Item usado apenas como ícone das conquistas (não aparece no
     * creative nem no JEI). A imagem vem do CustomModelData (1 a 12),
     * definido em models/item/advancement_icon.json.
     */
    public static final RegistryObject<Item> ADVANCEMENT_ICON =
            ITEMS.register(
                    "advancement_icon",
                    () -> new Item(
                            new Item.Properties()
                    )
            );

    private static AtomicCasingBlock<AtomicCasingBlockEntity>
    createCasing() {
        return new AtomicCasingBlock<>(
                BlockBehaviour.Properties.of()
                        .mapColor(MapColor.METAL),
                new TileEntityTypeRegistryObject<>(
                        ATOMIC_CASING_BLOCK_ENTITY
                )
        );
    }

    private static AtomicPortBlock
    createCasingPort() {
        return new AtomicPortBlock(
                BlockBehaviour.Properties.of()
                        .mapColor(MapColor.METAL),
                new TileEntityTypeRegistryObject<>(
                        ATOMIC_PORT_BLOCK_ENTITY
                )
        );
    }

    public AtomicAdditions(
            FMLJavaModLoadingContext context
    ) {
        IEventBus modEventBus =
                context.getModEventBus();

        modEventBus.addListener(
                this::commonSetup
        );

        modEventBus.addListener(
                this::clientSetup
        );

        ModLoadingContext.get().registerConfig(
                ModConfig.Type.COMMON,
                AtomicConfig.SPEC
        );

        SOUND_EVENTS.register(
                modEventBus
        );

        BLOCKS.register(
                modEventBus
        );

        BLOCK_ENTITIES.register(
                modEventBus
        );

        ITEMS.register(
                modEventBus
        );

        CREATIVE_MODE_TABS.register(
                modEventBus
        );

        AtomicRecipeSerializers.RECIPE_SERIALIZERS
                .register(
                        modEventBus
                );

        AtomicContainerTypes.CONTAINER_TYPES
                .register(
                        modEventBus
                );

        AtomicGases.GASES.register(
                modEventBus
        );

        MinecraftForge.EVENT_BUS.addListener(
                AtomicRecipes::addReloadListener
        );

        MinecraftForge.EVENT_BUS.addListener(
                AtomicActivatedCrystalRecipeInjector::onDatapackSync
        );

        MinecraftForge.EVENT_BUS.register(
                this
        );

        modEventBus.addListener(
                this::addCreative
        );
    }

    private void commonSetup(
            final FMLCommonSetupEvent event
    ) {
        event.enqueueWork(
                AtomicAdvancements::register
        );

        LOGGER.info(
                "Atomic Additions carregado com sucesso!"
        );
    }

    private void clientSetup(
            final FMLClientSetupEvent event
    ) {
        event.enqueueWork(() -> {
            MenuScreens.register(
                    AtomicContainerTypes.ATOMIC.get(),
                    AtomicScreen::new
            );

            BlockEntityRenderers.register(
                    ATOMIC_CASING_BLOCK_ENTITY.get(),
                    AtomicCasingRenderer::new
            );

            BlockEntityRenderers.register(
                    ATOMIC_PORT_BLOCK_ENTITY.get(),
                    AtomicCasingRenderer::new
            );
        });
    }

    private void addCreative(
            BuildCreativeModeTabContentsEvent event
    ) {
        if (event.getTabKey() ==
                CreativeModeTabs.BUILDING_BLOCKS) {

            event.accept(
                    CASING_ITEM.get()
            );

            event.accept(
                    CASING_PORT_ITEM.get()
            );

            event.accept(
                    NIOBIUM_COIL_ITEM.get()
            );
        }
    }

    @SubscribeEvent
    public void onServerStarting(
            ServerStartingEvent event
    ) {
        LOGGER.info(
                "Atomic Additions: servidor iniciado!"
        );
    }

    @Mod.EventBusSubscriber(
            modid = MODID,
            bus = Mod.EventBusSubscriber.Bus.MOD,
            value = Dist.CLIENT
    )
    public static class ClientModEvents {

        @SubscribeEvent
        public static void registerAdditionalModels(
                ModelEvent.RegisterAdditional event
        ) {
            event.register(
                    new ModelResourceLocation(
                            ResourceLocation.fromNamespaceAndPath(
                                    MODID,
                                    "activated_crystal_overlay"
                            ),
                            "inventory"
                    )
            );

            event.register(AtomicHeatModels.NIOBIUM);
            event.register(AtomicHeatModels.MEKANISM);
        }

        @SubscribeEvent
        public static void modifyBakingResult(
                ModelEvent.ModifyBakingResult event
        ) {
            event.getModels().computeIfPresent(
                    new ModelResourceLocation(
                            ResourceLocation.fromNamespaceAndPath(
                                    MODID,
                                    "activated_crystal"
                            ),
                            "inventory"
                    ),
                    (location, model) ->
                            new ActivatedCrystalBakedModel(
                                    model
                            )
            );
        }

        @SubscribeEvent
        public static void registerItemColors(
                RegisterColorHandlersEvent.Item event
        ) {
            event.register(
                    (stack, tintIndex) -> {

                        ResourceLocation sourceId =
                                ActivatedCrystalItem
                                        .getSourceCrystalId(
                                                stack
                                        );

                        if (sourceId == null
                                || sourceId.equals(
                                ResourceLocation.fromNamespaceAndPath(
                                        MODID,
                                        "activated_crystal"
                                )
                        )
                                || !BuiltInRegistries.ITEM.containsKey(
                                sourceId
                        )) {

                            return -1;
                        }

                        ItemStack sourceStack =
                                ActivatedCrystalItem
                                        .getSourceCrystalStack(
                                                stack
                                        );

                        if (sourceStack.isEmpty()) {
                            return -1;
                        }

                        return event.getItemColors()
                                .getColor(
                                        sourceStack,
                                        tintIndex
                                );
                    },
                    ACTIVATED_CRYSTAL.get()
            );
        }
    }
}